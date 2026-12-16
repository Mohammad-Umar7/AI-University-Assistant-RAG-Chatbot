import { useState, useCallback, useEffect } from 'react'
import ChatWindow from './components/ChatWindow'
import SuggestedQuestions from './components/SuggestedQuestions'
import { waitForReady, sendMessage } from './api'

const WELCOME = {
  role: 'assistant',
  content: "Ask me about programs, registration or campus life. I search a saved copy of AAU information. Please confirm current fees, dates and policies with the university.",
  sources: [],
}

export default function App() {
  const [messages, setMessages] = useState([WELCOME])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [status, setStatus] = useState('Connecting…')
  const [history, setHistory] = useState([])

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      if (active) setStatus(prev => prev === 'Connecting…' ? 'Saved notes' : prev)
    }, 5000)
    waitForReady().then(health => {
      if (active) setStatus(health.mode === 'retrieval' ? 'Source lookup' : 'Ready')
    }).catch(() => {
      if (active) setStatus(prev => prev === 'Connecting…' ? 'Saved notes' : prev)
    })
    return () => { active = false; clearTimeout(timer) }
  }, [])

  const handleSend = useCallback(async (text) => {
    const q = (text ?? input).trim()
    if (!q || isLoading) return

    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: q }])
    setIsLoading(true)

    try {
      const fallback = async () => {
        const { lookup } = await import('./lookup')
        return lookup(q)
      }
      const result = status === 'Saved notes'
        ? await fallback()
        : await sendMessage(q, history.slice(-6)).catch(fallback)
      setStatus({ local: 'Saved notes', retrieval: 'Source lookup', rag: 'Ready' }[result.mode] || 'Ready')
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: result.answer,
        sources: result.sources,
        isNew: result.mode === 'rag',
      }])
      if (result.mode !== 'local') setHistory(prev => [
        ...prev,
        { role: 'user', content: q },
        { role: 'assistant', content: result.answer },
      ])
    } catch (err) {
      setStatus('Check backend')
      const isWarming = err?.status === 503 || err?.message?.toLowerCase().includes('warming')
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: isWarming
          ? "I'm still warming up. Please wait a moment and send your question again."
          : "I couldn’t reach the assistant. Check the API connection and backend logs, then try again.",
        sources: [],
        isNew: true,
      }])
    } finally {
      setIsLoading(false)
    }
  }, [input, isLoading, history, status])

  const handleClear = () => {
    setMessages([WELCOME])
    setHistory([])
    setInput('')
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="app">
      <div className="chat-card">

        <header className="header">
          <div className="header-brand">
            <div className="header-logo">AAU</div>
            <div>
              <div className="header-title">AAU AI Assistant</div>
              <div className="header-sub" aria-live="polite">AAU · {status}</div>
            </div>
          </div>
          <button className="clear-btn" disabled={isLoading} onClick={handleClear}>Clear chat</button>
        </header>

        <ChatWindow messages={messages} isLoading={isLoading} />

        {messages.length <= 2 && (
          <SuggestedQuestions onSelect={handleSend} disabled={isLoading} />
        )}

        <div className="input-area">
          <input
            className="input-field"
            type="text"
            maxLength={2000}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Ask me anything about AAU..."
            disabled={isLoading}
          />
          <button
            className="send-btn"
            onClick={() => handleSend()}
            disabled={!input.trim() || isLoading}
          >
            Send
          </button>
        </div>

      </div>
    </div>
  )
}
