import { useLocale } from '../i18n/LocaleProvider';
import { useState, type FormEvent } from 'react';
import { LockKeyhole, X } from 'lucide-react';
import { Modal } from './Modal';

interface LoginProps {
  configured: boolean | null;
  isOffline: boolean;
  onClose: () => void;
  onSignIn: (id: string, password: string) => Promise<void>;
}

export function AuthorityLogin({ configured, isOffline, onClose, onSignIn }: LoginProps) {
  const { tr } = useLocale();
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSignIn(id.trim(), password);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tr("Unable to sign in. Try again."));
      setBusy(false);
    }
  }

  return (
    <Modal titleId="authority-sign-in" onClose={onClose}>
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h2 id="authority-sign-in" className="flex items-center gap-2 font-bold"><LockKeyhole className="h-5 w-5 shrink-0" /> {tr("Coastal authority login")}</h2>
          <button aria-label={tr("Close login")} type="button" onClick={onClose} className="touch-target grid shrink-0 place-items-center rounded-lg p-1 hover:bg-slate-200 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3 text-sm">
          <label className="block font-medium">{tr("Login ID")}<input required autoComplete="username" value={id} onChange={(event) => setId(event.target.value)}
              maxLength={80} className="mt-1 block w-full rounded-lg border border-slate-300 bg-transparent p-2.5 dark:border-slate-600" />
          </label>
          <label className="block font-medium">{tr("Password")}<input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)}
              maxLength={256} className="mt-1 block w-full rounded-lg border border-slate-300 bg-transparent p-2.5 dark:border-slate-600" />
          </label>
          {isOffline && <p role="status">{tr("Connect to the internet to sign in.")}</p>}
          {!isOffline && configured === false && <p role="status">{tr("Authority login has not been set up on this deployment.")}</p>}
          {error && <p role="alert" className="text-red-700 dark:text-red-300">{tr(error)}</p>}
          <button disabled={busy || isOffline || configured === false} type="submit"
            className="touch-target w-full rounded-lg bg-sky-700 p-2.5 font-semibold text-white disabled:opacity-50">
            {busy ? tr("Signing in…") : tr("Sign in")}
          </button>
        </form>
      </div>
    </Modal>
  );
}
