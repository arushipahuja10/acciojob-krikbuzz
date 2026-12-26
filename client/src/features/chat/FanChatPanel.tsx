import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Lock, MessageSquare, Send, ShieldAlert } from 'lucide-react';
import type { ChatMessage } from '@krikbuzz/shared';
import { Badge } from '../../components/ui/Badge';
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
  const [error, setError] = useState<{ code?: string; message: string } | null>(null);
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
        setError({
          code: res.status === 422 ? 'MODERATION' : res.status === 429 ? 'RATE_LIMIT' : undefined,
          message: data.error ?? 'Could not send message',
        });
        return;
      }
      setText('');
    } catch {
      setError({ message: 'Network error while sending message' });
    } finally {
      setSending(false);
    }
  }

  return (
    <Card className="p-5 flex flex-col h-[480px]">
      <div className="flex items-center justify-between mb-3 shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-shamrock" aria-hidden="true" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-vanilla">
            Stadium Fan Chat
          </h2>
        </div>
        <Badge tone="shamrock">AI Moderated</Badge>
      </div>

      {/* Chat message list */}
      <div
        aria-live="polite"
        aria-label="Live fan chat messages"
        className="flex-1 overflow-y-auto space-y-2.5 pr-1 mb-3"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <p className="text-xs font-medium text-ivory">No cheers yet — start the stand!</p>
            <p className="text-[11px] text-vanilla/60 mt-1">
              Max 5 messages per 10 seconds. Keep banter respectful.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = user?.id === msg.userId;
            return (
              <div
                key={msg.id}
                className={`rounded-xl border px-3 py-2 text-xs ${
                  isMe
                    ? 'bg-meat-brown/10 border-meat-brown/30 ml-6'
                    : 'bg-maastricht/65 border-vanilla/10 mr-6'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span
                    className={`font-semibold ${
                      isMe ? 'text-meat-brown' : 'text-shamrock'
                    }`}
                  >
                    {msg.userName}
                  </span>
                  <span className="font-mono text-[10px] text-vanilla/45 tabular-nums">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-ivory/95 leading-relaxed break-words">{msg.text}</p>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Error / Moderation / Rate-limit feedback */}
      {error && (
        <div
          role="alert"
          className="mb-2.5 flex items-start gap-2 rounded-xl bg-paradise/15 border border-paradise/35 px-3 py-2 text-xs text-paradise shrink-0"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error.message}</span>
        </div>
      )}

      {/* Input area */}
      {!user ? (
        <div className="rounded-xl bg-maastricht/65 border border-vanilla/10 p-3 flex items-center justify-center gap-2 text-xs text-vanilla/75 shrink-0">
          <Lock className="h-3.5 w-3.5 text-meat-brown" aria-hidden="true" />
          <span>Sign in to join the stadium chat.</span>
        </div>
      ) : (
        <form onSubmit={handleSend} className="flex items-center gap-2 shrink-0">
          <input
            type="text"
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Cheer for a boundary or discuss tactics..."
            aria-label="Chat message"
            className="flex-1 rounded-xl bg-maastricht border border-vanilla/15 px-3.5 py-2.5 text-xs sm:text-sm text-ivory placeholder:text-vanilla/40 focus:border-meat-brown focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="Send chat message"
            className="inline-flex items-center justify-center rounded-xl bg-meat-brown px-3.5 py-2.5 text-maastricht font-bold hover:bg-meat-brown/90 disabled:opacity-45 transition-opacity"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </Card>
  );
}
