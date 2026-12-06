import { useEffect, useRef } from 'react';
import { useToast } from '../toast.jsx';
import { api } from '../lib/api.js';
import { categoryStyle } from '../lib/categories.js';
import { fmtDate, fmtStamp, medal, ordinal } from '../lib/format.js';
import { useResource, useTitle } from '../lib/hooks.js';
import { CategoryChip, EmptyState, ErrorState, PageHeader, PageLoader } from '../components/ui.jsx';

const POLL_MS = 10000;
const HEIGHT = { 1: 'h-28', 2: 'h-20', 3: 'h-16' };
const BLOCK = { 1: 'from-amber-400 to-yellow-500', 2: 'from-slate-300 to-slate-400', 3: 'from-orange-400 to-amber-600' };

function Podium({ podium, fresh }) {
  const byPos = Object.fromEntries(podium.winners.map((w) => [w.position, w]));
  return (
    <article className={`card overflow-hidden p-5 ${fresh ? 'ring-2 ring-fuchsia-500/60' : ''}`}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <CategoryChip category={podium.event.category} />
        <span className="text-xs text-slate-500 dark:text-slate-400">{fresh && <b className="mr-2 text-fuchsia-600 dark:text-fuchsia-300">NEW</b>}Announced {fmtStamp(podium.publishedAt)}</span>
      </div>
      <h3 className="font-display text-lg font-bold">{podium.event.title}</h3>
      <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">{fmtDate(podium.event.startTime)} · {podium.event.venue}</p>
      <div className="grid grid-cols-3 items-end gap-2 text-center">
        {[2, 1, 3].map((pos) => {
          const w = byPos[pos];
          return (
            <div key={pos} className="flex flex-col items-center">
              {w ? (
                <>
                  <span className="text-2xl" aria-hidden="true">{medal(pos)}</span>
                  <p className="line-clamp-2 min-h-8 text-sm font-bold leading-tight">{w.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{w.department}</p>
                </>
              ) : <span className="h-10" />}
              <div className={`mt-2 flex w-full items-start justify-center rounded-t-xl bg-linear-to-b pt-1 text-sm font-bold text-slate-900 ${HEIGHT[pos]} ${w ? BLOCK[pos] : 'bg-slate-200/50 dark:bg-white/5'}`}>{ordinal(pos)}</div>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export default function LeaderboardPage() {
  useTitle('Leaderboard & Winners');
  const toast = useToast();
  const { data, error, loading, reload } = useResource(() => api.get('/results'), []);
  const seen = useRef(null);
  const fresh = useRef(new Set());

  // Live updates: poll, and announce podiums that appeared since the page opened.
  useEffect(() => {
    const id = setInterval(() => reload({ silent: true }), POLL_MS);
    return () => clearInterval(id);
  }, [reload]);

  useEffect(() => {
    if (!data) return;
    const key = (p) => `${p.event.id}@${p.publishedAt}`;
    if (seen.current) {
      data.podiums.filter((p) => !seen.current.has(key(p))).forEach((p) => {
        fresh.current.add(key(p));
        toast.success(`🏆 ${p.event.title}: ${p.winners[0].label} wins!`);
      });
    }
    seen.current = new Set(data.podiums.map(key));
  }, [data, toast]);

  const maxPoints = data && data.departments.length ? data.departments[0].points : 1;
  const latest = data && data.podiums[0];

  return (
    <div>
      <PageHeader eyebrow="Live results" title="Leaderboard & Winners"
        subtitle={data ? `Points: 🥇 ${data.pointsScheme[1]} · 🥈 ${data.pointsScheme[2]} · 🥉 ${data.pointsScheme[3]}` : undefined}
        actions={<span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-500/30 dark:text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />LIVE · updates every {POLL_MS / 1000}s</span>} />
      {loading ? <PageLoader /> : error && !data ? <ErrorState error={error} onRetry={reload} /> : data.podiums.length === 0 ? (
        <EmptyState emoji="🏆" title="No results yet">Winners will appear here the moment organisers announce them.</EmptyState>
      ) : (
        <div className="space-y-8">
          {latest && (
            <div className="rounded-2xl bg-linear-to-r from-fuchsia-600 to-amber-500 p-5 text-white shadow-lg">
              <p className="text-xs font-bold uppercase tracking-widest opacity-90">📣 Latest announcement</p>
              <p className="mt-1 font-display text-xl font-bold">{latest.event.title}: {medal(1)} {latest.winners[0].label} ({latest.winners[0].department}) takes the crown!</p>
            </div>
          )}
          <section>
            <h2 className="mb-3 font-display text-xl font-bold">🏛️ Department standings</h2>
            <div className="card divide-y divide-slate-200 dark:divide-white/10">
              {data.departments.map((d, i) => (
                <div key={d.department} className="flex items-center gap-4 px-5 py-3">
                  <span className="w-6 text-center font-display text-lg font-bold">{i + 1}</span>
                  <span className="w-14 font-bold">{d.department}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full bg-linear-to-r from-violet-500 to-fuchsia-500 transition-all duration-700" style={{ width: `${(d.points / maxPoints) * 100}%` }} /></div>
                  <span className="hidden text-xs text-slate-500 sm:inline dark:text-slate-400">🥇{d.gold} 🥈{d.silver} 🥉{d.bronze}</span>
                  <span className="w-16 text-right font-display text-lg font-bold">{d.points} pts</span>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h2 className="mb-3 font-display text-xl font-bold">🥇 Podium finishers</h2>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {data.podiums.map((p) => <Podium key={p.event.id} podium={p} fresh={fresh.current.has(`${p.event.id}@${p.publishedAt}`)} />)}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
