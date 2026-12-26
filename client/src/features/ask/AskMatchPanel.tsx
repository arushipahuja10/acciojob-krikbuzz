import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { useVoiceInput } from './useVoiceInput';

interface AskMatchPanelProps {
  matchId: string;
}

interface QaItem {
  id: string;
  question: string;
  answer: string;
  viaVoice?: boolean;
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
  const [speakAnswers, setSpeakAnswers] = useState(true);
  const [history, setHistory] = useState<QaItem[]>([]);

  useEffect(() => {
    setHistory([]);
    setError(null);
  }, [matchId]);

  const speakText = useCallback(
    (text: string) => {
      if (!speakAnswers || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.02;
      window.speechSynthesis.speak(utterance);
    },
    [speakAnswers]
  );

  const submitQuestion = useCallback(
    async (rawQuestion: string, viaVoice = false) => {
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
          { id: `${Date.now()}`, question: trimmed, answer: data.answer, viaVoice },
          ...prev,
        ]);
        setQuestion('');
        if (viaVoice) {
          speakText(data.answer);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to reach match stats desk');
      } finally {
        setLoading(false);
      }
    },
    [loading, matchId, speakText]
  );

  const handleVoiceTranscript = useCallback(
    (transcript: string) => {
      setQuestion(transcript);
      submitQuestion(transcript, true);
    },
    [submitQuestion]
  );

  const {
    supported: voiceSupported,
    listening,
    interimText,
    voiceError,
    startListening,
    stopListening,
  } = useVoiceInput(handleVoiceTranscript);

  useEffect(() => {
    if (interimText) {
      setQuestion(interimText);
    }
  }, [interimText]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitQuestion(question, false);
  }

  return (
    <Card className="overflow-hidden">
      <div className="px-4 py-2.5 bg-[#faf7ee] dark:bg-[#132f3a] border-b border-[var(--border-hairline)] flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Ask Match Stats
        </h2>
        <div className="flex items-center gap-2">
          {voiceSupported && 'speechSynthesis' in window && (
            <button
              type="button"
              onClick={() => {
                setSpeakAnswers((prev) => !prev);
                window.speechSynthesis.cancel();
              }}
              aria-pressed={speakAnswers}
              title={speakAnswers ? 'Voice replies on' : 'Voice replies muted'}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium bg-surface-2 text-ink-secondary hover:text-ink-primary"
            >
              {speakAnswers ? (
                <Volume2 className="h-3 w-3 text-shamrock" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3 w-3 text-ink-muted" aria-hidden="true" />
              )}
              <span>Voice</span>
            </button>
          )}
          <span className="text-[11px] text-ink-muted">Live DB Q&amp;A</span>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => submitQuestion(q, false)}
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
            placeholder={listening ? 'Listening... speak your question' : 'Ask or tap mic...'}
            aria-label="Ask a question about the match"
            maxLength={300}
            className="flex-1 rounded-md bg-inset hairline-border px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-shamrock focus:outline-none"
          />

          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            disabled={!voiceSupported || loading}
            aria-label={listening ? 'Stop voice input' : 'Ask by voice'}
            title={
              !voiceSupported
                ? 'Voice input requires Chrome/Edge/Safari SpeechRecognition'
                : listening
                  ? 'Stop listening'
                  : 'Ask by voice'
            }
            className={`inline-flex items-center justify-center rounded-md px-2.5 py-2 font-semibold transition-colors disabled:opacity-40 ${
              listening
                ? 'bg-paradise text-white animate-pulse'
                : 'bg-surface-2 text-ink-primary hover:bg-meat-brown hover:text-maastricht'
            }`}
          >
            {listening ? (
              <MicOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="submit"
            disabled={loading || question.trim().length < 2}
            aria-label="Submit match question"
            className="inline-flex items-center justify-center rounded-md bg-moss px-3 py-2 text-white font-semibold hover:bg-shamrock disabled:opacity-45 transition-colors"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        {(error || voiceError) && (
          <p role="alert" className="text-xs text-paradise font-medium">
            {error ?? voiceError}
          </p>
        )}

        {loading && (
          <p className="text-xs text-ink-muted animate-pulse">Checking match records...</p>
        )}

        {history.length > 0 && (
          <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pt-2 max-h-72 overflow-y-auto">
            {history.map((item) => (
              <div key={item.id} className="py-2.5 space-y-1">
                <p className="text-[11px] font-bold text-ink-muted flex items-center gap-1.5">
                  {item.viaVoice && <Mic className="h-3 w-3 text-shamrock" aria-hidden="true" />}
                  <span>{item.question}</span>
                </p>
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
