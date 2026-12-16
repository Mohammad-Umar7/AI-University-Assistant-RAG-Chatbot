const QUESTIONS = [
  'Which undergraduate programs does the College of Engineering offer?',
  'Where is the Abu Dhabi campus?',
  'How do I register for courses?',
  'Is there a gym on campus?',
  'What postgraduate programs does the College of Engineering offer?',
  'What can I use Moodle for?',
]

export default function SuggestedQuestions({ onSelect, disabled }) {
  return (
    <div className="suggestions">
      {QUESTIONS.map(q => (
        <button
          key={q}
          className="chip"
          onClick={() => onSelect(q)}
          disabled={disabled}
        >
          {q}
        </button>
      ))}
    </div>
  )
}
