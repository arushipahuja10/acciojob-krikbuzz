import { useState, type FormEvent } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { useAuth } from './AuthContext';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await signup(email, password, name);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-maastricht/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-harbor border border-vanilla/15 shadow-card p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-meat-brown" aria-hidden="true" />
            <h2 id="auth-modal-title" className="text-lg font-bold text-ivory">
              {mode === 'login' ? 'Welcome back' : 'Join Krikbuzz Live'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="rounded-lg p-1.5 text-vanilla/70 hover:bg-slate-teal hover:text-ivory"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-maastricht/70 p-1 mb-5 border border-vanilla/10">
          {(['login', 'signup'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold capitalize transition-colors ${
                mode === tab
                  ? 'bg-slate-teal text-meat-brown'
                  : 'text-vanilla/70 hover:text-ivory'
              }`}
            >
              {tab === 'login' ? 'Log in' : 'Sign up'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-vanilla/80 mb-1.5">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Virat Fan"
                className="w-full rounded-xl bg-maastricht border border-vanilla/15 px-3.5 py-2.5 text-sm text-ivory placeholder:text-vanilla/40 focus:border-meat-brown focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-vanilla/80 mb-1.5">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@krikbuzz.live"
              className="w-full rounded-xl bg-maastricht border border-vanilla/15 px-3.5 py-2.5 text-sm text-ivory placeholder:text-vanilla/40 focus:border-meat-brown focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-vanilla/80 mb-1.5">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl bg-maastricht border border-vanilla/15 px-3.5 py-2.5 text-sm text-ivory placeholder:text-vanilla/40 focus:border-meat-brown focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-paradise/15 border border-paradise/35 px-3 py-2 text-xs text-paradise">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-meat-brown px-4 py-2.5 text-sm font-bold text-maastricht hover:bg-meat-brown/90 disabled:opacity-50 transition-opacity"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Log in'
                : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  );
}
