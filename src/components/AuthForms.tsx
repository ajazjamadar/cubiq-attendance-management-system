'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { ArrowRight, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { loginAction } from '@/app/actions/auth';

function SignInButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="site-button" disabled={pending}>
      {pending ? <>Signing in… <LoaderCircle size={17} className="animate-spin" aria-hidden /></>
        : <>Sign in <ArrowRight size={17} aria-hidden /></>}
    </button>
  );
}

export function SignInForm({ next, loggedOut }: { next: string | null; loggedOut: boolean }) {
  const [showPassword, setShowPassword] = useState(false);
  const [error, action] = useFormState(loginAction, '');

  return (
    <>
      {error
        ? <p className="auth-status" role="alert">{error}</p>
        : loggedOut && <p className="auth-status" role="status">You have signed out.</p>}
      <form className="auth-form" action={action}>
        {next && <input type="hidden" name="redirect" value={next} />}
        <label className="auth-field">
          Login ID
          <input name="username" autoComplete="username" autoCapitalize="off" spellCheck={false} maxLength={160} required />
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
        <SignInButton />
      </form>
      <p className="auth-divider"><Link href="/help#support" className="site-text-link">Need help signing in?</Link></p>
    </>
  );
}
