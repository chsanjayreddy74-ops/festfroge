import { useEffect, useState } from 'react';
import { useToast } from '../toast.jsx';
import { api } from '../lib/api.js';
import { fmtDateTime, medal, ordinal } from '../lib/format.js';
import { useResource, useTitle } from '../lib/hooks.js';
import { EmptyState, ErrorState, PageHeader, PageLoader, Spinner } from '../components/ui.jsx';

function Panel({ event, onChanged }) {
  const toast = useToast();
  const { data, error, loading } = useResource(() => Promise.all([api.get(`/events/${event.id}/registrations`), api.get(`/events/${event.id}/winners`)]), [event.id, event.hasResults]);
  const [pick, setPick] = useState({ 1: '', 2: '', 3: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    const next = { 1: '', 2: '', 3: '' };
    data[1].winners.forEach((w) => (next[w.position] = String(w.registrationId)));
    setPick(next);
  }, [data]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState error={error} />;
  const regs = data[0].registrations;
  const label = (r) => `${r.teamName || r.leader.name} — ${r.leader.name} (${r.leader.department}) · ${r.regCode}`;

  async function publish() {
    const winners = [1, 2, 3].filter((p) => pick[p]).map((p) => ({ position: p, registrationId: Number(pick[p]) }));
    setBusy(true);
    try {
      await api.put(`/events/${event.id}/winners`, { winners });
      toast.success('Winners published – the leaderboard is updated');
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function unpublish() {
    setBusy(true);
    try {
      await api.del(`/events/${event.id}/winners`);
      toast.info('Results unpublished');
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  const taken = (p, id) => [1, 2, 3].some((q) => q !== p && pick[q] === String(id));
  return (
    <div className="card p-5">
      <h2 className="font-display text-xl font-bold">{event.title}</h2>
      <p className="mb-4 text-sm text-slate-500">{fmtDateTime(event.startTime)} · {regs.length} entries</p>
      {regs.length < 1 ? <p className="text-sm text-slate-500">No registrations to choose from.</p> : (
        <div className="space-y-3">
          {[1, 2, 3].map((p) => (
            <div key={p}>
              <label htmlFor={`pos-${p}`} className="label">{medal(p)} {ordinal(p)} place{p > 1 ? ' (optional)' : ''}</label>
              <select id={`pos-${p}`} className="input" value={pick[p]} onChange={(e) => setPick((x) => ({ ...x, [p]: e.target.value }))}>
                <option value="">— Select —</option>
                {regs.map((r) => <option key={r.id} value={r.id} disabled={taken(p, r.id)}>{label(r)}</option>)}
              </select>
            </div>
          ))}
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="button" className="btn-primary" disabled={busy || !pick[1] || (pick[3] && !pick[2])} onClick={publish}>
              {busy && <Spinner className="h-4 w-4" />}{event.hasResults ? 'Update winners' : '📣 Publish winners'}
            </button>
            {event.hasResults && <button type="button" className="btn-secondary" disabled={busy} onClick={unpublish}>Unpublish</button>}
          </div>
          {pick[3] && !pick[2] && <p className="field-error">Choose 2nd place before 3rd.</p>}
        </div>
      )}
    </div>
  );
}

export default function ResultsAdminPage() {
  useTitle('Publish results');
  const { data, error, loading, reload } = useResource(() => api.get('/events'), []);
  const [selId, setSelId] = useState(null);
  const events = data ? data.events : [];
  const completed = events.filter((e) => e.status === 'Completed');
  const upcoming = events.filter((e) => e.status !== 'Completed');
  const sel = completed.find((e) => e.id === selId) || completed[0];

  return (
    <div>
      <PageHeader eyebrow="Organiser" title="Publish results" subtitle="Announce 1st, 2nd and 3rd place for completed events. The public leaderboard updates instantly." />
      {loading ? <PageLoader /> : error ? <ErrorState error={error} onRetry={reload} /> : completed.length === 0 ? (
        <EmptyState emoji="⏳" title="No completed events yet">Winners can be published once an event has finished. {upcoming.length} event(s) still to go.</EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="space-y-2" role="listbox" aria-label="Completed events">
            {completed.map((e) => (
              <button key={e.id} type="button" role="option" aria-selected={sel && sel.id === e.id} onClick={() => setSelId(e.id)}
                className={`card w-full cursor-pointer p-4 text-left transition ${sel && sel.id === e.id ? 'ring-2 ring-violet-500' : 'hover:bg-slate-50 dark:hover:bg-white/10'}`}>
                <p className="font-semibold">{e.title}</p>
                <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">{e.registrationCount} entries <span className={`rounded-full px-2 py-0.5 font-semibold ${e.hasResults ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>{e.hasResults ? 'Published' : 'Pending'}</span></p>
              </button>
            ))}
          </div>
          {sel && <Panel key={sel.id} event={sel} onChanged={() => reload({ silent: true })} />}
        </div>
      )}
    </div>
  );
}
