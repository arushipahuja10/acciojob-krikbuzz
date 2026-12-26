import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Lock, Send, ShieldAlert } from 'lucide-react';
import type { ChatMessage } from '@krikbuzz/shared';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../auth/AuthContext';

interface FanChatPanelProps {
  matchId: string;
  messages: ChatMessage[];
}

export function FanChatPanel({ matchId, messages }: FanChatPanelProps) {
  const { user, token } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!token || !text.trim()) return;

    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/matches/${matchId}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text: text.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not send message');
        return;
      }
      setText('');
    } catch {
      setError('Network error while sending message');
    } finally {
      setSending(false);
    }
  }

  return (
    <Card className="flex flex-col h-[460px] overflow-hidden">
      <div className="px-4 py-2.5 bg-[#faf7ee] dark:bg-[#132f3a] border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
        <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Fan Chat
        </h2>
        <span className="text-[11px] text-ink-muted">Moderated</span>
      </div>

      <div
        aria-live="polite"
        aria-label="Live fan chat messages"
        className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)] px-4"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center">
            <p className="text-xs font-semibold text-ink-primary">No messages yet</p>
            <p className="text-[11px] text-ink-muted mt-1">
              Share your match take (max 5 msgs / 10s).
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = user?.id === msg.userId;
            return (
              <div key={msg.id} className="py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-bold ${
                      isMe ? 'text-crimson dark:text-meat-brown' : 'text-moss dark:text-shamrock'
                    }`}
                  >
                    {msg.userName}
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="mt-0.5 text-ink-primary leading-snug break-words">{msg.text}</p>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {error && (
        <div
          role="alert"
          className="mx-3 mb-2 flex items-start gap-2 rounded bg-paradise/10 px-3 py-2 text-xs text-paradise font-medium shrink-0"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="p-3 bg-inset border-t border-[var(--border-hairline)] shrink-0">
        {!user ? (
          <div className="flex items-center justify-center gap-2 text-xs text-ink-muted py-1">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign in to chat</span>
          </div>
        ) : (
          <form onSubmit={handleSend} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={300}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message..."
              aria-label="Chat message"
              className="flex-1 rounded-md bg-surface hairline-border px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-shamrock focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Send chat message"
              className="inline-flex items-center justify-center rounded-md bg-moss px-3 py-2 text-white font-semibold hover:bg-shamrock disabled:opacity-45 transition-colors"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        )}
      </div>
    </Card>
  );
}
