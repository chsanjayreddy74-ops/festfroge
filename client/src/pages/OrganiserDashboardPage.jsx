import { useState } from 'react';
import { useToast } from '../toast.jsx';
import { api, saveBlob } from '../lib/api.js';
import { categoryStyle } from '../lib/categories.js';
import { fmtDate, fmtMoney } from '../lib/format.js';
import { useResource, useTitle } from '../lib/hooks.js';
import ParticipantsModal from '../components/ParticipantsModal.jsx';
import { ErrorState, PageHeader, PageLoader, ProgressBar, StatCard, StatusBadge } from '../components/ui.jsx';

export default function OrganiserDashboardPage() {
  useTitle('Organiser dashboard');
  const toast = useToast();
  const { data, error, loading, reload } = useResource(() => api.get('/analytics'), []);
  const [viewing, setViewing] = useState(null);
  const [exporting, setExporting] = useState(null);

  async function exportCsv(ev) {
    setExporting(ev.id);
    try {
      const { blob, filename } = await api.download(`/events/${ev.id}/export.csv`);
      saveBlob(blob, filename);
      toast.success(`Exported ${ev.title}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(null);
    }
  }

  if (loading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const maxCat = Math.max(1, ...data.byCategory.map((c) => c.registrations));

  return (
    <div>
      <PageHeader eyebrow="Organiser dashboard" title="Fest overview" subtitle="Live numbers across all events." />
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard emoji="🎪" label="Total events" value={data.totalEvents} />
        <StatCard emoji="🎟️" label="Total registrations" value={data.totalRegistrations} hint={`${data.totalParticipants} participants`} accent="from-sky-500 to-cyan-400" />
        <StatCard emoji="💰" label="Revenue collected" value={fmtMoney(data.revenue)} accent="from-emerald-500 to-lime-400" />
        <StatCard emoji="🏛️" label="Top department" value={data.topDepartment ? data.topDepartment.name : '—'} hint={data.topDepartment ? `${data.topDepartment.registrations} registrations` : 'No registrations yet'} accent="from-amber-500 to-orange-400" />
      </div>

      <section className="card mb-8 p-5">
        <h2 className="mb-4 font-display text-lg font-bold">Registrations by category</h2>
        <div className="space-y-3">
          {data.byCategory.map((c) => (
            <div key={c.category} className="flex items-center gap-3 text-sm">
              <span className="w-24 shrink-0 font-medium">{categoryStyle(c.category).emoji} {c.category}</span>
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className={`h-full rounded-full ${categoryStyle(c.category).fill}`} style={{ width: `${(c.registrations / maxCat) * 100}%` }} /></div>
              <span className="w-10 text-right font-bold">{c.registrations}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card overflow-hidden">
        <h2 className="border-b border-slate-200 p-5 font-display text-lg font-bold dark:border-white/10">Events & participant exports</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-white/5">
              <tr><th className="px-5 py-3">Event</th><th>When</th><th>Status</th><th className="w-44">Filled</th><th>Revenue</th><th className="px-5 text-right">Participants</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {data.events.map((e) => (
                <tr key={e.id}>
                  <td className="px-5 py-3 font-semibold">{e.title}<br /><span className="text-xs font-normal text-slate-500">{categoryStyle(e.category).emoji} {e.category}</span></td>
                  <td>{fmtDate(e.startTime)}</td>
                  <td><StatusBadge status={e.status} /></td>
                  <td><ProgressBar value={e.registered} max={e.capacity} /><span className="text-xs text-slate-500">{e.registered}/{e.capacity}</span></td>
                  <td>{fmtMoney(e.revenue)}</td>
                  <td className="px-5 py-2 text-right">
                    <div className="flex justify-end gap-2">
                      <button type="button" className="btn-secondary btn-sm" onClick={() => setViewing(e)}>View</button>
                      <button type="button" className="btn-primary btn-sm" disabled={exporting === e.id || e.registrationCount === 0} onClick={() => exportCsv(e)}>⬇ CSV</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {viewing && <ParticipantsModal event={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
