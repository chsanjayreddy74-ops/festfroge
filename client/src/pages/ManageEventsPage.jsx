import { useState } from 'react';
import { useToast } from '../toast.jsx';
import { api } from '../lib/api.js';
import { categoryStyle } from '../lib/categories.js';
import { fmtDateTime, fmtMoney, teamLabel } from '../lib/format.js';
import { useResource, useTitle } from '../lib/hooks.js';
import EventForm from '../components/EventForm.jsx';
import { ConfirmDialog, EmptyState, ErrorState, PageHeader, PageLoader, StatusBadge } from '../components/ui.jsx';

export default function ManageEventsPage() {
  useTitle('Manage events');
  const toast = useToast();
  const { data, error, loading, reload } = useResource(() => api.get('/events'), []);
  const [editing, setEditing] = useState(null); // null | 'new' | event
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  async function save(body) {
    if (editing === 'new') {
      await api.post('/events', body);
      toast.success('Event created');
    } else {
      await api.put(`/events/${editing.id}`, body);
      toast.success('Event updated');
    }
    setEditing(null);
    reload({ silent: true });
  }

  async function remove() {
    setBusy(true);
    try {
      await api.del(`/events/${deleting.id}`);
      toast.success(`Deleted ${deleting.title}`);
      setDeleting(null);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader eyebrow="Organiser" title="Manage events" subtitle="Create, edit and delete fest events." actions={<button type="button" className="btn-primary" onClick={() => setEditing('new')}>+ New event</button>} />
      {loading ? <PageLoader /> : error ? <ErrorState error={error} onRetry={reload} /> : data.events.length === 0 ? (
        <EmptyState title="No events yet" action={<button type="button" className="btn-primary" onClick={() => setEditing('new')}>Create the first event</button>}>Add your first event to open registrations.</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-white/5">
              <tr><th className="px-5 py-3">Event</th><th>When / where</th><th>Format</th><th>Registered</th><th>Status</th><th className="px-5 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {data.events.map((e) => (
                <tr key={e.id}>
                  <td className="px-5 py-3 font-semibold">{e.title}<br /><span className="text-xs font-normal text-slate-500">{categoryStyle(e.category).emoji} {e.category}</span></td>
                  <td>{fmtDateTime(e.startTime)}<br /><span className="text-xs text-slate-500">📍 {e.venue}</span></td>
                  <td>{teamLabel(e)}<br /><span className="text-xs text-slate-500">{fmtMoney(e.fee)}</span></td>
                  <td>{e.registered} / {e.capacity}</td>
                  <td><StatusBadge status={e.status} /></td>
                  <td className="px-5 text-right">
                    <div className="flex justify-end gap-2">
                      <button type="button" className="btn-secondary btn-sm" onClick={() => setEditing(e)}>Edit</button>
                      <button type="button" className="btn-danger btn-sm" onClick={() => setDeleting(e)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <EventForm event={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSave={save} />}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} busy={busy} danger title="Delete event?" confirmLabel="Delete event"
        message={deleting ? `"${deleting.title}" and its ${deleting.registrationCount} registration(s) and any published results will be permanently removed.` : ''} />
    </div>
  );
}
