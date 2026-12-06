import { useState } from 'react';
import { CATEGORIES_FALLBACK } from '../lib/categories.js';
import { Field, Modal, Spinner } from './ui.jsx';

const toForm = (e) =>
  e
    ? {
        title: e.title, category: e.category, description: e.description, venue: e.venue, startTime: e.startTime,
        durationMin: String(e.durationMin), teamMode: e.isTeam ? 'team' : 'solo', teamSize: String(e.isTeam ? e.teamSize : 4),
        feeMode: e.isFree ? 'free' : 'paid', fee: String(e.isFree ? 100 : e.fee), capacity: String(e.capacity),
      }
    : {
        title: '', category: 'Technical', description: '', venue: '', startTime: '', durationMin: '60',
        teamMode: 'solo', teamSize: '4', feeMode: 'free', fee: '100', capacity: '30',
      };

export default function EventForm({ event, onClose, onSave }) {
  const [f, setF] = useState(() => toForm(event));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const body = {
      title: f.title, category: f.category, description: f.description, venue: f.venue, startTime: f.startTime,
      durationMin: f.durationMin, teamSize: f.teamMode === 'team' ? f.teamSize : 1,
      fee: f.feeMode === 'paid' ? f.fee : 0, capacity: f.capacity,
    };
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      await onSave(body);
    } catch (err) {
      setErrors(err.details || {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  const radio = (name, value, label) => (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="radio" name={name} checked={f[name] === value} onChange={() => setF((x) => ({ ...x, [name]: value }))} className="accent-violet-600" />
      {label}
    </label>
  );

  return (
    <Modal
      open
      size="lg"
      onClose={busy ? () => {} : onClose}
      title={event ? 'Edit event' : 'Create event'}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="event-form" className="btn-primary" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />}
            {event ? 'Save changes' : 'Create event'}
          </button>
        </>
      }
    >
      <form id="event-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {formError && <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm font-medium text-rose-700 sm:col-span-2 dark:text-rose-300">{formError}</div>}
        <div className="sm:col-span-2">
          <Field label="Title" error={errors.title}>{(p) => <input {...p} value={f.title} onChange={set('title')} maxLength={100} />}</Field>
        </div>
        <Field label="Category" error={errors.category}>
          {(p) => <select {...p} value={f.category} onChange={set('category')}>{CATEGORIES_FALLBACK.map((c) => <option key={c}>{c}</option>)}</select>}
        </Field>
        <Field label="Venue" error={errors.venue}>{(p) => <input {...p} value={f.venue} onChange={set('venue')} />}</Field>
        <Field label="Date & time" error={errors.startTime}>{(p) => <input {...p} type="datetime-local" value={f.startTime} onChange={set('startTime')} />}</Field>
        <Field label="Duration (minutes)" error={errors.durationMin}>{(p) => <input {...p} type="number" min="15" max="720" value={f.durationMin} onChange={set('durationMin')} />}</Field>
        <div className="sm:col-span-2">
          <Field label="Description" error={errors.description}>{(p) => <textarea {...p} rows={3} maxLength={1500} value={f.description} onChange={set('description')} />}</Field>
        </div>
        <div>
          <p className="label">Participation</p>
          <div className="flex gap-4">{radio('teamMode', 'solo', 'Solo')}{radio('teamMode', 'team', 'Team')}</div>
          {f.teamMode === 'team' && (
            <div className="mt-2"><Field label="Max team size (incl. leader)" error={errors.teamSize}>{(p) => <input {...p} type="number" min="2" max="10" value={f.teamSize} onChange={set('teamSize')} />}</Field></div>
          )}
        </div>
        <div>
          <p className="label">Registration fee</p>
          <div className="flex gap-4">{radio('feeMode', 'free', 'Free')}{radio('feeMode', 'paid', 'Paid')}</div>
          {f.feeMode === 'paid' && (
            <div className="mt-2"><Field label="Fee per registration (₹)" error={errors.fee}>{(p) => <input {...p} type="number" min="1" value={f.fee} onChange={set('fee')} />}</Field></div>
          )}
        </div>
        <Field label="Max participants" error={errors.capacity} hint="Team members count towards capacity.">
          {(p) => <input {...p} type="number" min="1" value={f.capacity} onChange={set('capacity')} />}
        </Field>
      </form>
    </Modal>
  );
}
