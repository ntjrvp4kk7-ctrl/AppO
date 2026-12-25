import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { UserAccount } from '../types/worklog';
import { saveStoredAuth } from '../utils/storage';

interface AuthModalProps {
  isOpen: boolean;
  currentUser?: UserAccount;
  onClose: () => void;
  onAuthSuccess: (token: string, user: UserAccount) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onAuthSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [workerName, setWorkerName] = useState('');
  const [bossName, setBossName] = useState('');
  const [bossEmail, setBossEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const payload =
      mode === 'login'
        ? { email, password }
        : {
            email,
            password,
            workerName: workerName || 'Coleby Braddy',
            bossName: bossName || 'Jermaine',
            bossEmail: bossEmail || 'jermaine@company.com',
            companyName: 'Field Services',
          };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed. Please check credentials.');
      }

      saveStoredAuth(data.token, data.user);
      onAuthSuccess(data.token, data.user);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred. Check server connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'technician@paintpros.com',
          password: 'password123',
        }),
      });

      const data = await res.json();

      if (res.ok) {
        saveStoredAuth(data.token, data.user);
        onAuthSuccess(data.token, data.user);
        onClose();
      } else {
        const regRes = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'technician@paintpros.com',
            password: 'password123',
            workerName: 'Coleby Braddy',
            bossName: 'Jermaine',
            bossEmail: 'jermaine@company.com',
            companyName: 'Field Services',
          }),
        });
        const regData = await regRes.json();
        if (regRes.ok) {
          saveStoredAuth(regData.token, regData.user);
          onAuthSuccess(regData.token, regData.user);
          onClose();
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in duration-150 p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-fl-surface border-t sm:border border-fl-border rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        <div className="pt-3 pb-1 flex justify-center sm:hidden">
          <div className="w-10 h-1 rounded-full bg-fl-border-strong" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-fl-border bg-fl-surface">
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-medium text-fl-muted hover:text-fl-text transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <span className="text-base font-bold text-fl-text tracking-tight">
            {mode === 'login' ? 'Sign In' : 'New Account'}
          </span>
          <div className="w-12" />
        </div>

        {/* Mode Switcher */}
        <div className="p-4 pb-2 bg-fl-bg">
          <div className="p-1 bg-fl-surface-2 border border-fl-border rounded-xl flex gap-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className={`flex-1 min-h-[38px] text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-fl-surface text-fl-text shadow-xs border border-fl-border'
                  : 'text-fl-muted hover:text-fl-text'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
              }}
              className={`flex-1 min-h-[38px] text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-fl-surface text-fl-text shadow-xs border border-fl-border'
                  : 'text-fl-muted hover:text-fl-text'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        {/* Error message */}
        {errorMsg && (
          <div className="mx-4 mt-2 p-3 bg-fl-danger-soft border border-fl-danger/30 rounded-xl text-xs text-fl-danger flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4 bg-fl-bg">
          <div className="bg-fl-surface rounded-2xl border border-fl-border overflow-hidden divide-y divide-fl-border">
            {mode === 'register' && (
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <label className="text-sm font-medium text-fl-text-secondary w-24 shrink-0">
                  Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Coleby Braddy"
                  value={workerName}
                  onChange={(e) => setWorkerName(e.target.value)}
                  className="w-full bg-transparent text-right text-sm font-medium text-fl-text placeholder:text-fl-muted focus:outline-none"
                />
              </div>
            )}

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <label className="text-sm font-medium text-fl-text-secondary w-24 shrink-0">
                Email
              </label>
              <input
                type="email"
                required
                placeholder="tech@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent text-right text-sm font-medium text-fl-text placeholder:text-fl-muted focus:outline-none"
              />
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <label className="text-sm font-medium text-fl-text-secondary w-24 shrink-0">
                Password
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent text-right text-sm font-medium text-fl-text placeholder:text-fl-muted focus:outline-none"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-fl-muted px-1">Supervisor Details</div>
              <div className="bg-fl-surface rounded-2xl border border-fl-border overflow-hidden divide-y divide-fl-border">
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <label className="text-sm font-medium text-fl-text-secondary w-24 shrink-0">
                    Boss Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Jermaine"
                    value={bossName}
                    onChange={(e) => setBossName(e.target.value)}
                    className="w-full bg-transparent text-right text-sm font-medium text-fl-text placeholder:text-fl-muted focus:outline-none"
                  />
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <label className="text-sm font-medium text-fl-text-secondary w-24 shrink-0">
                    Boss Email
                  </label>
                  <input
                    type="email"
                    placeholder="jermaine@company.com"
                    value={bossEmail}
                    onChange={(e) => setBossEmail(e.target.value)}
                    className="w-full bg-transparent text-right text-sm font-medium text-fl-text placeholder:text-fl-muted focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[46px] py-3 bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg font-bold rounded-xl text-sm active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Connecting...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>

          {mode === 'login' && (
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={handleDemoSignIn}
                className="text-xs font-semibold text-fl-accent hover:underline cursor-pointer"
              >
                Quick Sign In (Coleby Braddy)
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
