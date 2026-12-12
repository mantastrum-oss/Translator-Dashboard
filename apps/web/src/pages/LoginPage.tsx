import { useState, type FormEvent } from 'react';

import { login, type LoginResult } from '../api/client';
import mascot from '../assets/mascot.png';

const messages: Record<Exclude<LoginResult, 'ok'>, string> = {
  wrong_password: 'Neteisingas slaptažodis.',
  too_many_attempts: 'Per daug bandymų. Bandykite po minutės.',
  unavailable: 'Nepavyksta pasiekti serverio. Bandykite dar kartą.'
};

export function LoginPage() {
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password || pending) return;
    setPending(true);
    setError(null);
    const result = await login(password);
    setPending(false);
    if (result !== 'ok') setError(messages[result]);
  }

  return (
    <main className="login-bg flex min-h-screen items-center justify-center px-4 py-16 font-body text-fg">
      <form onSubmit={submit} className="card w-full max-w-[400px] !gap-0 !p-8 max-sm:!p-6" noValidate>
        <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-accent/10 shadow-[0_0_0_1px_rgb(169_139_250/30%),0_0_40px_rgb(117_112_255/35%)]">
          <img src={mascot} alt="" width={72} height={72} className="size-[72px]" />
        </span>
        <h1 className="m-0 mt-6 text-center font-heading text-[28px] font-bold leading-9 tracking-[-0.03em]">Vertėjo analitika</h1>
        <p className="m-0 mt-2 text-center text-sm text-lead">Prisijunkite, kad matytumėte boto statistiką.</p>

        <label htmlFor="dashboard-password" className="label mt-8 block">
          Slaptažodis
        </label>
        <input
          id="dashboard-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'login-error' : undefined}
          className="input input-plain mt-2 !h-11 !text-base"
        />
        {error && (
          <p id="login-error" role="alert" className="m-0 mt-3 rounded-[10px] bg-danger/10 px-3 py-2 text-sm text-danger-fg">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending || !password} className="btn btn-primary mt-6 !h-11 w-full">
          {pending ? 'Jungiamasi…' : 'Prisijungti'}
        </button>
      </form>
    </main>
  );
}
