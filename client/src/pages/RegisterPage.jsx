import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { api } from '../lib/api.js';
import { useResource, useTitle } from '../lib/hooks.js';
import { Field, Spinner } from '../components/ui.jsx';
import { AuthShell, PasswordInput } from './LoginPage.jsx';

const FALLBACK_DEPARTMENTS = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'MBA'];
const EMPTY = { name: '', email: '', rollNo: '', department: '', password: '', confirm: '', role: 'student', organiserCode: '' };

function validate(f, meta) {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'Enter your full name';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter a valid e-mail address';
  else if (meta && meta.collegeEmailDomain && !f.email.trim().toLowerCase().endsWith(`@${meta.collegeEmailDomain}`)) {
    e.email = `Use your college e-mail (@${meta.collegeEmailDomain})`;
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9/-]{3,19}$/.test(f.rollNo.trim())) e.rollNo = 'Roll number must be 4–20 letters/digits, e.g. 24CS1045';
  if (!f.department) e.department = 'Choose your department';
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(f.password)) e.password = 'At least 8 characters with a letter and a digit';
  if (f.confirm !== f.password) e.confirm = 'Passwords do not match';
  if (f.role === 'organiser' && !f.organiserCode.trim()) e.organiserCode = 'Enter the organiser access code';
  return e;
}

export default function RegisterPage() {
  useTitle('Sign up');
  const { register } = useAuth();
  const toast = useToast();
  const { data: meta } = useResource(() => api.get('/meta'), []);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const departments = (meta && meta.departments) || FALLBACK_DEPARTMENTS;
  const organiserAllowed = !meta || meta.organiserSignup;

  async function submit(e) {
    e.preventDefault();
    const next = validate(form, meta);
    setErrors(next);
    setFormError('');
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        rollNo: form.rollNo.trim(),
        department: form.department,
        password: form.password,
      };
      if (form.role === 'organiser') Object.assign(payload, { role: 'organiser', organiserCode: form.organiserCode.trim() });
      const user = await register(payload);
      toast.success(`Account created – welcome, ${user.name.split(' ')[0]}!`); // route guard redirects
    } catch (err) {
      setErrors(err.details || {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Use your college e-mail and roll number so teammates and organisers can find you."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-violet-600 hover:underline dark:text-violet-300">
            Log in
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

        {organiserAllowed && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5" role="radiogroup" aria-label="Account type">
            {[
              ['student', '🎓 Student'],
              ['organiser', '🛠️ Organiser'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={form.role === value}
                onClick={() => setForm((f) => ({ ...f, role: value }))}
                className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  form.role === value ? 'bg-white text-violet-700 shadow dark:bg-violet-600 dark:text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <Field label="Full name" error={errors.name}>
          {(p) => <input {...p} value={form.name} onChange={set('name')} autoComplete="name" placeholder="Aarav Sharma" />}
        </Field>
        <Field label="College e-mail" error={errors.email} hint={meta && meta.collegeEmailDomain ? `Must end with @${meta.collegeEmailDomain}` : undefined}>
          {(p) => <input {...p} type="email" value={form.email} onChange={set('email')} autoComplete="email" placeholder="you@college.edu" />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Roll number" error={errors.rollNo}>
            {(p) => <input {...p} value={form.rollNo} onChange={set('rollNo')} autoComplete="off" placeholder="24CS1045" />}
          </Field>
          <Field label="Department" error={errors.department}>
            {(p) => (
              <select {...p} value={form.department} onChange={set('department')}>
                <option value="">Select…</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" error={errors.password}>
            {(p) => <PasswordInput inputProps={p} value={form.password} onChange={set('password')} autoComplete="new-password" placeholder="8+ chars, letters & digits" />}
          </Field>
          <Field label="Confirm password" error={errors.confirm}>
            {(p) => <input {...p} type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" placeholder="Repeat password" />}
          </Field>
        </div>

        {form.role === 'organiser' && (
          <Field label="Organiser access code" error={errors.organiserCode} hint="Ask the fest core team for this code.">
            {(p) => <input {...p} value={form.organiserCode} onChange={set('organiserCode')} autoComplete="off" />}
          </Field>
        )}

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />}
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}
