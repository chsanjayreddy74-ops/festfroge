import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { Field, Spinner } from '../components/ui.jsx';
import { useTitle } from '../lib/hooks.js';

const DEMO = [
  { label: 'Student', identifier: 'student@festforge.edu', password: 'Student@123' },
  { label: 'Organiser', identifier: 'admin@festforge.edu', password: 'Admin@123' },
];

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto grid max-w-5xl items-center gap-10 lg:grid-cols-2">
      <div className="hidden lg:block">
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-violet-600 dark:text-violet-300">TechnoVaganza 2026</p>
        <h2 className="font-display text-5xl font-bold leading-tight tracking-tight">
          Your fest,
          <br />
          <span className="bg-linear-to-r from-violet-500 via-fuchsia-500 to-amber-400 bg-clip-text text-transparent">forged in one place.</span>
        </h2>
        <ul className="mt-8 space-y-3 text-slate-600 dark:text-slate-300">
          <li>🎟️ One-click registration with a digital entry pass</li>
          <li>🗓️ A live schedule that warns you about clashes</li>
          <li>🏆 Results and the department leaderboard, the moment they drop</li>
        </ul>
      </div>
      <div className="card p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>}
        <div className="mt-6">{children}</div>
        {footer && <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">{footer}</p>}
      </div>
    </div>
  );
}

export function PasswordInput({ inputProps, value, onChange, autoComplete, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...inputProps} type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} placeholder={placeholder} className={`${inputProps.className} pr-16`} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-2 my-auto h-8 cursor-pointer rounded-lg px-2 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}

export default function LoginPage() {
  useTitle('Log in');
  const { login } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (!form.identifier.trim()) next.identifier = 'Enter your college e-mail or roll number';
    if (!form.password) next.password = 'Enter your password';
    setErrors(next);
    setFormError('');
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const user = await login(form.identifier.trim(), form.password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`); // the route guard then redirects
    } catch (err) {
      setErrors(err.details || {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in with your college e-mail or roll number."
      footer={
        <>
          New to FestForge?{' '}
          <Link to="/register" className="font-semibold text-violet-600 hover:underline dark:text-violet-300">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {formError && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:text-rose-300">
            {formError}
          </div>
        )}
        <Field label="College e-mail or roll number" error={errors.identifier}>
          {(p) => <input {...p} value={form.identifier} onChange={set('identifier')} autoComplete="username" placeholder="24CS1045 or you@college.edu" autoFocus />}
        </Field>
        <Field label="Password" error={errors.password}>
          {(p) => <PasswordInput inputProps={p} value={form.password} onChange={set('password')} autoComplete="current-password" placeholder="Your password" />}
        </Field>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />}
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      {import.meta.env.DEV && (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-3 text-xs dark:border-white/15">
          <p className="mb-2 font-semibold text-slate-600 dark:text-slate-300">Demo accounts (dev build only)</p>
          <div className="flex flex-wrap gap-2">
            {DEMO.map((d) => (
              <button
                key={d.label}
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => {
                  setForm({ identifier: d.identifier, password: d.password });
                  setErrors({});
                  setFormError('');
                }}
              >
                Fill {d.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthShell>
  );
}
