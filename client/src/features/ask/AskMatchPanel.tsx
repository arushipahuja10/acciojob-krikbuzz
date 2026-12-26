import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { Card } from '../../components/ui/Card';

interface AskMatchPanelProps {
  matchId: string;
}

interface QaItem {
  id: string;
  question: string;
  answer: string;
}

const SUGGESTED_QUESTIONS = [
  'Who is the top scorer?',
  'Who is the best bowler so far?',
  'What is the current run rate?',
  'How many runs in the last over?',
];

export function AskMatchPanel({ matchId }: AskMatchPanelProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<QaItem[]>([]);

  async function submitQuestion(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to query match data');
      }
      setHistory((prev) => [
        { id: `${Date.now()}`, question: trimmed, answer: data.answer },
        ...prev,
      ]);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach match stats desk');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitQuestion(question);
  }

  return (
    <Card className="overflow-hidden">
      <div className="px-4 py-2.5 bg-inset border-b border-[var(--border-hairline)] flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Ask Match Stats
        </h2>
        <span className="text-[11px] text-ink-muted">Live DB Q&amp;A</span>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => submitQuestion(q)}
              className="rounded bg-inset hairline-border px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-shamrock hover:text-ink-primary transition-colors disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about batters, bowlers, overs..."
            aria-label="Ask a question about the match"
            maxLength={300}
            className="flex-1 rounded-md bg-inset hairline-border px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-shamrock focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || question.trim().length < 2}
            aria-label="Submit match question"
            className="inline-flex items-center justify-center rounded-md bg-moss px-3 py-2 text-white font-semibold hover:bg-shamrock disabled:opacity-45 transition-colors"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        {error && (
          <p role="alert" className="text-xs text-paradise font-medium">
            {error}
          </p>
        )}

        {loading && (
          <p className="text-xs text-ink-muted animate-pulse">Checking match records...</p>
        )}

        {history.length > 0 && (
          <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pt-2 max-h-72 overflow-y-auto">
            {history.map((item) => (
              <div key={item.id} className="py-2.5 space-y-1">
                <p className="text-[11px] font-bold text-ink-muted">{item.question}</p>
                <p className="text-xs sm:text-sm text-ink-primary leading-snug">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
