import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { api } from '../lib/api.js';
import { fmtDate, fmtMoney, fmtRange, medal, ordinal } from '../lib/format.js';
import { useResource, useTitle } from '../lib/hooks.js';
import EntryPass from '../components/EntryPass.jsx';
import { CategoryChip, ConfirmDialog, EmptyState, ErrorState, Modal, PageHeader, PageLoader, StatCard, StatusBadge } from '../components/ui.jsx';

export default function MyRegistrationsPage() {
  useTitle('My registrations');
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useResource(() => api.get('/registrations/mine'), []);
  const [pass, setPass] = useState(null);
  const [cancel, setCancel] = useState(null);
  const [busy, setBusy] = useState(false);

  const regs = data ? data.registrations : [];
  const upcoming = regs.filter((r) => r.event.status !== 'Completed');
  const conflicts = regs.filter((r) => r.conflict);
  const spent = regs.reduce((n, r) => n + r.amountPaid, 0);

  async function doCancel() {
    setBusy(true);
    try {
      await api.del(`/registrations/${cancel.id}`);
      toast.success(`Cancelled registration for ${cancel.event.title}`);
      setCancel(null);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader eyebrow="Student dashboard" title={`Hi, ${user.name.split(' ')[0]} 👋`} subtitle="Your registrations and digital entry passes." actions={<Link to="/events" className="btn-primary">Browse events</Link>} />
      {loading ? <PageLoader /> : error ? <ErrorState error={error} onRetry={reload} /> : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard emoji="🎟️" label="Registered events" value={regs.length} />
            <StatCard emoji="⏳" label="Upcoming" value={upcoming.length} accent="from-sky-500 to-cyan-400" />
            <StatCard emoji="⚠️" label="Schedule clashes" value={conflicts.length} accent="from-amber-500 to-orange-400" hint={conflicts.length ? 'See warnings below' : 'All clear'} />
            <StatCard emoji="💰" label="Fees paid" value={fmtMoney(spent)} accent="from-emerald-500 to-lime-400" />
          </div>

          {conflicts.length > 0 && (
            <div role="alert" className="mb-6 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
              <p className="font-bold">⚠️ You have overlapping events</p>
              <ul className="mt-1 list-disc pl-5">
                {conflicts.map((r) => <li key={r.id}>{r.event.title} overlaps with {r.conflictsWith.map((c) => c.title).join(', ')}</li>)}
              </ul>
              <p className="mt-1">Cancel one of them from the cards below, or pick who attends which.</p>
            </div>
          )}

          {regs.length === 0 ? (
            <EmptyState emoji="🎟️" title="No registrations yet" action={<Link to="/events" className="btn-primary">Find an event</Link>}>
              Register for an event and your entry pass will show up here.
            </EmptyState>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {regs.map((r) => (
                <article key={r.id} className={`card p-5 ${r.conflict ? 'ring-2 ring-amber-500/60' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <CategoryChip category={r.event.category} />
                    <StatusBadge status={r.event.status} />
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold">{r.event.title}</h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">📅 {fmtDate(r.event.startTime)} · {fmtRange(r.event.startTime, r.event.endTime)}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">📍 {r.event.venue}</p>
                  {r.teamName && <p className="text-sm text-slate-600 dark:text-slate-300">👥 {r.teamName} · {r.participantCount} members</p>}
                  <p className="mt-3 inline-block rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-sm font-bold dark:bg-white/10">{r.regCode}</p>
                  {r.placement && <p className="mt-2 text-sm font-bold text-amber-600 dark:text-amber-300">{medal(r.placement)} {ordinal(r.placement)} place!</p>}
                  {r.conflict && <p className="mt-2 text-sm font-semibold text-amber-700 dark:text-amber-300">⚠️ Overlaps with {r.conflictsWith.map((c) => c.title).join(', ')}</p>}
                  <div className="mt-4 flex gap-2">
                    <button type="button" className="btn-primary btn-sm flex-1" onClick={() => setPass(r)}>View entry pass</button>
                    {(r.event.status === 'Open' || r.event.status === 'Filling Fast') && (
                      <button type="button" className="btn-secondary btn-sm" onClick={() => setCancel(r)}>Cancel</button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <Modal open={!!pass} onClose={() => setPass(null)} title="Digital entry pass" size="sm" footer={<><button type="button" className="btn-secondary" onClick={() => setPass(null)}>Close</button><button type="button" className="btn-primary" onClick={() => window.print()}>🖨 Print / Save PDF</button></>}>
        {pass && <EntryPass registration={pass} />}
      </Modal>
      <ConfirmDialog open={!!cancel} onClose={() => setCancel(null)} onConfirm={doCancel} busy={busy} danger title="Cancel registration?" confirmLabel="Yes, cancel" message={cancel ? `This frees your spot in ${cancel.event.title} and invalidates pass ${cancel.regCode}.` : ''} />
    </div>
  );
}
