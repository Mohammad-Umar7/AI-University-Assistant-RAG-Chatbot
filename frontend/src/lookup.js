// Keep a searchable copy of the public notes in the static build for API outages.
import notes from '../../backend/data/aau_knowledge_base.txt?raw'

function terms(text) {
  const stop = new Set('a an and are at can do does for from how i in is it of on the to what where which who my there offer available about me tell aau university'.split(' '))
  return new Set((text.toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter(w => !stop.has(w)).map(w => w.replace(/s$/, '')))
}

const passages = notes.split('== SECTION:').slice(1).flatMap(section => {
  const [heading, ...body] = section.trim().split('\n')
  const title = heading.replace(/==$/, '').trim()
  if (title.startsWith('Academic Calendar')) return []
  let college = ''
  return body.join('\n').trim().split(/\n\s*\n/).map(block => {
    if (block.startsWith('College of ')) college = block.split('\n')[0]
    else if (!block.startsWith('Postgraduate Programs:')) college = ''
    const text = college && !block.startsWith(college) ? college + '\n' + block : block
    return {title, text, words: terms(text), heading: terms(text.split('\n').slice(0,2).join(' '))}
  })
})

export function lookup(question) {
  const words = [...terms(question)]
  const ranked = passages.map(p => {
    const found = words.filter(w => p.words.has(w))
    return {p, score: found.length + found.filter(w => p.heading.has(w)).length * 0.25, count: found.length}
  }).sort((a,b) => b.score - a.score)
  const {p, count} = ranked[0]
  const matched = count > 0 && count >= words.length * 0.6 && !/\b(calendar|when|dates?|20\d\d)\b/i.test(question)
  return {
    mode: 'local',
    answer: '**Saved notes · keyword search only**\n\n' + (matched
      ? p.text.replaceAll('\n', '  \n')
      : 'I couldn’t verify that in the saved notes. Please check www.aau.ac.ae.'),
    sources: matched ? [p.title] : [],
  }
}
