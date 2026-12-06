import { api, saveBlob } from '../lib/api.js';
import { useResource } from '../lib/hooks.js';
import { useToast } from '../toast.jsx';
import { useState } from 'react';
import { ErrorState, Modal, PageLoader, Spinner } from './ui.jsx';

export default function ParticipantsModal({ event, onClose }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { data, error, loading, reload } = useResource(() => api.get(`/events/${event.id}/registrations`), [event.id]);

  async function exportCsv() {
    setBusy(true);
    try {
      const { blob, filename } = await api.download(`/events/${event.id}/export.csv`);
      saveBlob(blob, filename);
      toast.success('Participant list downloaded');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={`Participants · ${event.title}`}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
          <button type="button" className="btn-primary" onClick={exportCsv} disabled={busy || !data || data.registrations.length === 0}>
            {busy && <Spinner className="h-4 w-4" />}⬇ Export CSV
          </button>
        </>
      }
    >
      {loading ? <PageLoader /> : error ? <ErrorState error={error} onRetry={reload} /> : data.registrations.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">No registrations yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr><th className="py-2 pr-3">Reg ID</th><th className="pr-3">Leader</th><th className="pr-3">Dept</th><th className="pr-3">Team / members</th><th>Paid</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {data.registrations.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-3 font-mono text-xs">{r.regCode}</td>
                  <td className="pr-3">{r.leader.name}<br /><span className="text-xs text-slate-500">{r.leader.rollNo}</span></td>
                  <td className="pr-3">{r.leader.department}</td>
                  <td className="pr-3">{r.teamName ? <b>{r.teamName}: </b> : null}{r.members.map((m) => m.name).join(', ') || '—'}</td>
                  <td>{r.amountPaid ? `₹${r.amountPaid}` : 'Free'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
