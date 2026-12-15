'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { loginAction } from '@/app/actions/auth';
import type { Portal } from '@/lib/roles';

export function SignInForm({ portal, next, loggedOut }: { portal: Portal; next?: string; loggedOut?: boolean }) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    data.set('portal', portal);
    if (next) data.set('redirect', next);
    setBusy(true);
    setError('');
    try {
      const result = await loginAction(data);
      if (!result.success) {
        setError(result.error || 'Check your credentials and try again.');
        setBusy(false);
        return;
      }
      router.replace(result.redirectUrl);
      router.refresh();
    } catch {
      setError('Unable to sign in right now. Try again shortly.');
      setBusy(false);
    }
  }

  return (
    <>
      {error
        ? <p className="auth-status" role="alert">{error}</p>
        : loggedOut && <p className="auth-status" role="status">You have signed out.</p>}
      <form className="auth-form" onSubmit={submit}>
        <label className="auth-field">
          Login ID
          <input name="username" autoComplete="username" autoCapitalize="off" spellCheck={false} maxLength={128} required />
        </label>
        <div className="auth-field">
          <label htmlFor="password">Password</label>
          <div className="auth-password">
            <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required />
            <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        <button type="submit" className="site-button" disabled={busy}>
          Sign in {busy ? <LoaderCircle size={17} className="animate-spin" /> : <ArrowRight size={17} />}
        </button>
      </form>
      <p className="auth-divider">Need access or a password reset? Contact your administrator.</p>
    </>
  );
}
