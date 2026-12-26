import { useState, type FormEvent } from 'react';
import { Send, ShieldCheck, Sparkles } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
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
  'Who will win the match?',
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
      setError(err instanceof Error ? err.message : 'Unable to reach AI desk');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitQuestion(question);
  }

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-meat-brown" aria-hidden="true" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-vanilla">
            Ask the Match
          </h2>
        </div>
        <Badge tone="moss">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          <span>DB Grounded</span>
        </Badge>
      </div>

      <p className="text-xs text-vanilla/70 leading-relaxed">
        Answers are computed strictly from live match deliveries—never guessed or extrapolated.
      </p>

      {/* Quick ask chips */}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => submitQuestion(q)}
            className="rounded-full border border-vanilla/15 bg-maastricht/75 px-2.5 py-1 text-[11px] font-medium text-vanilla/85 hover:border-meat-brown/50 hover:text-meat-brown transition-colors disabled:opacity-50"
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
          placeholder="Ask about top scorer, run rate, wickets..."
          aria-label="Ask a question about the match"
          maxLength={300}
          className="flex-1 rounded-xl bg-maastricht border border-vanilla/15 px-3.5 py-2.5 text-xs sm:text-sm text-ivory placeholder:text-vanilla/40 focus:border-meat-brown focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 2}
          aria-label="Submit match question"
          className="inline-flex items-center justify-center rounded-xl bg-meat-brown px-3.5 py-2.5 text-maastricht font-bold hover:bg-meat-brown/90 disabled:opacity-45 transition-opacity"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {error && (
        <p role="alert" className="text-xs text-paradise">
          {error}
        </p>
      )}

      {loading && (
        <div className="rounded-xl border border-vanilla/10 bg-maastricht/60 p-3 text-xs text-vanilla/70 animate-pulse">
          Querying verified match stats...
        </div>
      )}

      {history.length > 0 && (
        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
          {history.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-vanilla/10 bg-maastricht/65 p-3.5 space-y-1.5"
            >
              <p className="text-[11px] font-semibold text-meat-brown">
                Q: {item.question}
              </p>
              <p className="text-xs sm:text-sm text-ivory leading-relaxed">
                {item.answer}
              </p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
