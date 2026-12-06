import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { api } from '../lib/api.js';
import { CATEGORIES_FALLBACK, categoryStyle } from '../lib/categories.js';
import { distinctDays, fmtCountdown, fmtDate, parseLocal } from '../lib/format.js';
import { useNow, useResource, useTitle } from '../lib/hooks.js';
import EventCard from '../components/EventCard.jsx';
import RegisterModal from '../components/RegisterModal.jsx';
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui.jsx';

const pill = (active) =>
  `cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
    active ? 'bg-violet-600 text-white shadow' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-white/5 dark:text-slate-200 dark:ring-white/10 dark:hover:bg-white/10'
  }`;

export default function EventsPage() {
  useTitle('Events');
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const now = useNow(60000);
  const { data, error, loading, reload } = useResource(() => api.get('/events'), [user && user.id]);
  const [category, setCategory] = useState('All');
  const [day, setDay] = useState('All');
  const [q, setQ] = useState('');
  const [target, setTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const events = data ? data.events : [];
  const days = useMemo(() => distinctDays(events), [events]);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return events.filter(
      (e) =>
        (category === 'All' || e.category === category) &&
        (day === 'All' || e.startTime.startsWith(day)) &&
        (!needle || `${e.title} ${e.description} ${e.venue} ${e.category}`.toLowerCase().includes(needle)),
    );
  }, [events, category, day, q]);

  const next = events.find((e) => parseLocal(e.startTime).getTime() > now);

  async function submit(ev, body) {
    const out = await api.post(`/events/${ev.id}/register`, body);
    toast.success(`Registered for ${ev.title}! Pass ID: ${out.registration.regCode}`);
    if (out.conflicts.length) toast.warning(`Heads up: this overlaps with ${out.conflicts.map((c) => c.title).join(', ')}.`);
    setTarget(null);
    reload({ silent: true });
  }

  async function startRegister(ev) {
    if (!user) return navigate('/login', { state: { from: '/events' } });
    if (ev.isTeam || !ev.isFree) return setTarget(ev); // team form / payment confirmation
    setBusyId(ev.id); // free solo event: one click
    try {
      await submit(ev, {});
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-violet-700 via-fuchsia-700 to-amber-600 p-6 text-white shadow-xl sm:p-10">
        <p className="text-xs font-bold uppercase tracking-widest opacity-90">Annual tech & cultural fest</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">TechnoVaganza 2026</h1>
        <p className="mt-2 max-w-xl opacity-95">Pick your events, register solo or with your team, and grab your digital pass.</p>
        {next && (
          <p className="mt-5 inline-block rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold backdrop-blur">
            ⏳ Next up: {next.title} · starts in {fmtCountdown(parseLocal(next.startTime).getTime() - now)}
          </p>
        )}
      </section>

      <section className="space-y-3" aria-label="Filters">
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true">🔍</span>
          <input className="input pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events, venues or categories…" aria-label="Search events" />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Category">
          {['All', ...CATEGORIES_FALLBACK].map((c) => (
            <button key={c} type="button" className={pill(category === c)} onClick={() => setCategory(c)} aria-pressed={category === c}>
              {c === 'All' ? '✨ All' : `${categoryStyle(c).emoji} ${c}`}
            </button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Day">
          <button type="button" className={pill(day === 'All')} onClick={() => setDay('All')} aria-pressed={day === 'All'}>All days</button>
          {days.map((d, i) => (
            <button key={d} type="button" className={pill(day === d)} onClick={() => setDay(d)} aria-pressed={day === d}>
              Day {i + 1} · {fmtDate(`${d}T00:00`)}
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <SkeletonCards />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : filtered.length === 0 ? (
        <EmptyState emoji="🔎" title="No events match" action={<button type="button" className="btn-secondary" onClick={() => { setCategory('All'); setDay('All'); setQ(''); }}>Clear filters</button>}>
          Try a different category, day or keyword.
        </EmptyState>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((e) => (
            <EventCard key={e.id} event={e} user={user} busy={busyId === e.id} onRegister={startRegister} />
          ))}
        </div>
      )}

      {target && <RegisterModal event={target} user={user} onClose={() => setTarget(null)} onSubmit={submit} />}
    </div>
  );
}
