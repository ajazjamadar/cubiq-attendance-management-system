'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Copy, KeyRound, LoaderCircle, Search } from 'lucide-react';
import { resetManagedCredentials } from '@/app/actions/credentials';
import { formatRoleLabel } from '@/lib/roles';
import type { User } from '@/types';

type Account = Pick<User, 'user_id' | 'name' | 'username' | 'role' | 'status'>;
type Credentials = Extract<Awaited<ReturnType<typeof resetManagedCredentials>>, { success: true }>;

export default function CredentialsClient({ accounts }: { accounts: Account[] }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Account>();
  const [changedIds, setChangedIds] = useState<Record<string, string>>({});
  const [credentials, setCredentials] = useState<Credentials>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const resetPanel = useRef<HTMLElement>(null);

  const search = query.trim().toLowerCase();
  const visible = accounts.filter((account) => {
    const username = changedIds[account.user_id] || account.username;
    return [account.name, username, formatRoleLabel(account.role)].some((text) => text.toLowerCase().includes(search));
  });

  function open(account: Account) {
    setSelected({ ...account, username: changedIds[account.user_id] || account.username });
    setCredentials(undefined);
    setError('');
    setCopied(false);
    requestAnimationFrame(() => resetPanel.current?.focus());
  }

  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await resetManagedCredentials(new FormData(event.currentTarget));
      if (result.success) {
        setChangedIds((previous) => ({ ...previous, [selected.user_id]: result.username }));
        setCredentials(result);
      } else {
        setError(result.error);
      }
    } catch {
      setError('The credentials could not be reset. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function copyCredentials() {
    if (!credentials) return;
    try {
      await navigator.clipboard.writeText([
        `Sign-in page: ${new URL(credentials.signIn, window.location.origin).href}`,
        `Login ID: ${credentials.username}`,
        `Password: ${credentials.password}`,
      ].join('\n'));
      setCopied(true);
    } catch {
      setError('Copy is unavailable. Select and copy the credentials below.');
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(270px,380px)]">
      <section className="glass-panel min-w-0 p-4 sm:p-5" aria-label="Account directory">
        <label className="auth-field">
          Search accounts
          <span className="flex items-center gap-2">
            <Search size={18} aria-hidden="true" />
            <input type="search" placeholder="Name, login ID or role" value={query} onChange={(event) => setQuery(event.target.value)} />
          </span>
        </label>
        <ul className="mt-4 divide-y divide-storm-200 dark:divide-white/10">
          {visible.map((account) => (
            <li key={account.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-bold">{account.name}</p>
                <p className="break-all text-xs text-storm-600 dark:text-storm-300">{changedIds[account.user_id] || account.username}</p>
                <p className="mt-1 text-xs text-storm-600 dark:text-storm-300">{formatRoleLabel(account.role)} · {account.status === 'ACTIVE' ? 'Active' : 'Inactive'}</p>
              </div>
              <button type="button" className="btn-secondary" onClick={() => open(account)} disabled={busy}>Reset credentials</button>
            </li>
          ))}
          {!visible.length && <li className="py-4 text-sm text-storm-600 dark:text-storm-300">No matching accounts.</li>}
        </ul>
      </section>
      <section ref={resetPanel} tabIndex={-1} className="glass-panel self-start p-5" aria-labelledby="credential-reset-heading">
        <span className="site-icon"><KeyRound size={20} aria-hidden="true" /></span>
        <h2 id="credential-reset-heading" className="mt-3 text-xl font-bold tracking-tight">
          {selected ? selected.name : 'Reset sign-in credentials'}
        </h2>
        {error && <p className="auth-status" role="alert">{error}</p>}
        {credentials ? (
          <div className="mt-4 space-y-3 text-sm">
            <p role="status">Credentials updated. Existing sessions for this account have ended.</p>
            <dl className="grid gap-2 rounded-xl border border-storm-200 p-3 dark:border-white/15">
              <div><dt className="text-xs font-semibold">Login ID</dt><dd className="break-all font-mono">{credentials.username}</dd></div>
              <div><dt className="text-xs font-semibold">New password</dt><dd className="break-all font-mono">{credentials.password}</dd></div>
            </dl>
            <button className="btn-primary" type="button" onClick={copyCredentials}><Copy size={16} /> {copied ? 'Copied' : 'Copy credentials'}</button>
            {credentials.self && <p className="auth-hint"><Link className="site-text-link" href={credentials.signIn}>Sign in with your new credentials</Link> after you save them.</p>}
          </div>
        ) : selected ? (
          <form className="auth-form" key={selected.user_id} onSubmit={reset}>
            <input type="hidden" name="user_id" value={selected.user_id} />
            <label className="auth-field">Login ID<input name="username" defaultValue={selected.username} maxLength={64} minLength={3} autoComplete="off" autoCapitalize="off" required /></label>
            <label className="auth-field">New password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} /><small>Leave blank to generate a password.</small></label>
            <p className="auth-hint">Copy the new credentials after saving. The account holder will need to sign in again.</p>
            <button type="submit" className="site-button" disabled={busy}>{busy && <LoaderCircle size={16} className="animate-spin" />} Save new credentials</button>
          </form>
        ) : (
          <p className="auth-hint mt-2">Select an account to update its login ID and issue a new password.</p>
        )}
      </section>
    </div>
  );
}
