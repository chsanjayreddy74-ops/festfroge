import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { api } from '../lib/api.js';
import { categoryStyle } from '../lib/categories.js';
import { fmtDate, fmtLongDate, fmtRange, fmtTime } from '../lib/format.js';
import { useResource, useTitle } from '../lib/hooks.js';
import { CategoryChip, EmptyState, ErrorState, PageHeader, PageLoader, StatusBadge } from '../components/ui.jsx';

export default function SchedulePage() {
  useTitle('Schedule');
  const { user } = useAuth();
  const { data, error, loading, reload } = useResource(() => api.get('/schedule'), [user && user.id]);
  const [dayIdx, setDayIdx] = useState(0);
  const [mineOnly, setMineOnly] = useState(false);
  const isStudent = user && user.role === 'student';

  const days = data ? data.days : [];
  const day = days[Math.min(dayIdx, Math.max(days.length - 1, 0))];
  const slots = useMemo(() => {
    if (!day) return [];
    return day.slots
      .map((s) => ({ ...s, events: s.events.filter((e) => !mineOnly || e.registered) }))
      .filter((s) => s.events.length);
  }, [day, mineOnly]);

  return (
    <div>
      <PageHeader eyebrow="Timeline" title="Fest schedule" subtitle="Every event, day by day, grouped by time slot and venue." />
      {loading ? <PageLoader /> : error ? <ErrorState error={error} onRetry={reload} /> : days.length === 0 ? (
        <EmptyState title="Nothing scheduled yet">Events will appear here once organisers add them.</EmptyState>
      ) : (
        <>
          {isStudent && data.conflictCount > 0 && (
            <div role="alert" className="mb-5 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
              ⚠️ <b>{data.conflictCount} of your registered events overlap.</b> They're flagged below – see <Link to="/my" className="font-semibold underline">My Registrations</Link> to cancel one.
            </div>
          )}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Fest days">
              {days.map((d, i) => (
                <button key={d.date} type="button" role="tab" aria-selected={i === dayIdx} onClick={() => setDayIdx(i)}
                  className={`cursor-pointer whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${i === dayIdx ? 'bg-violet-600 text-white shadow' : 'bg-white ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-white/5 dark:ring-white/10'}`}>
                  Day {d.dayNumber} · {fmtDate(`${d.date}T00:00`)}
                </button>
              ))}
            </div>
            {isStudent && (
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input type="checkbox" className="accent-violet-600" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /> Only my events
              </label>
            )}
          </div>
          <h2 className="mb-4 font-display text-xl font-bold">{fmtLongDate(`${day.date}T00:00`)}</h2>

          {slots.length === 0 ? (
            <EmptyState emoji="📭" title="No registered events on this day"><Link to="/events" className="underline">Browse events</Link> to add some.</EmptyState>
          ) : (
            <ol className="relative space-y-6 border-l-2 border-violet-500/30 pl-6">
              {slots.map((s) => (
                <li key={s.time} className="relative">
                  <span className="absolute -left-[33px] top-1 h-4 w-4 rounded-full border-4 border-violet-500 bg-white dark:bg-slate-950" aria-hidden="true" />
                  <p className="mb-2 font-display text-lg font-bold">{fmtTime(`${day.date}T${s.time}`)}</p>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {s.events.map((e) => (
                      <div key={e.id} className={`card relative overflow-hidden p-4 ${e.conflict ? 'ring-2 ring-amber-500/70' : e.registered ? 'ring-2 ring-emerald-500/50' : ''}`}>
                        <span className={`absolute inset-y-0 left-0 w-1 ${categoryStyle(e.category).dot}`} aria-hidden="true" />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <CategoryChip category={e.category} />
                          <StatusBadge status={e.status} />
                        </div>
                        <h3 className="mt-2 font-semibold">{e.title}</h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300">📍 {e.venue}</p>
                        <p className="text-sm text-slate-600 dark:text-slate-300">🕒 {fmtRange(e.startTime, e.endTime)}</p>
                        {e.registered && <p className="mt-2 text-xs font-bold text-emerald-600 dark:text-emerald-300">✅ You're registered</p>}
                        {e.conflict && <p className="mt-1 text-xs font-bold text-amber-700 dark:text-amber-300">⚠️ Clashes with {e.conflictsWith.map((c) => c.title).join(', ')}</p>}
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
