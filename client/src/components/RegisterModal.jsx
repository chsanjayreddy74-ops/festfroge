import { useEffect, useState } from 'react';
import { fmtDate, fmtMoney, fmtRange, teamLabel } from '../lib/format.js';
import { Field, Modal, Spinner } from './ui.jsx';

const blank = () => ({ name: '', rollNo: '' });

/** Team form (team events) and/or payment confirmation (paid events). Solo free events never open this. */
export default function RegisterModal({ event, user, onClose, onSubmit }) {
  const [teamName, setTeamName] = useState('');
  const [mates, setMates] = useState([blank()]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTeamName('');
    setMates([blank()]);
    setErrors({});
    setFormError('');
  }, [event && event.id]);

  if (!event) return null;
  const maxMates = event.teamSize - 1;
  const setMate = (i, k, v) => setMates((m) => m.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  async function submit(e) {
    e.preventDefault();
    const local = {};
    if (event.isTeam) {
      mates.forEach((m, i) => {
        if (m.name.trim().length < 2) local[`teammates.${i}.name`] = 'Enter teammate name';
        if (!/^[A-Za-z0-9][A-Za-z0-9/-]{3,19}$/.test(m.rollNo.trim())) local[`teammates.${i}.rollNo`] = 'Valid roll number needed';
      });
      const rolls = mates.map((m) => m.rollNo.trim().toUpperCase());
      rolls.forEach((r, i) => {
        if (r && (r === user.rollNo.toUpperCase() || rolls.indexOf(r) !== i)) local[`teammates.${i}.rollNo`] = 'Duplicate roll number';
      });
    }
    setErrors(local);
    setFormError('');
    if (Object.keys(local).length) return;

    setBusy(true);
    try {
      await onSubmit(event, event.isTeam ? { teamName: teamName.trim(), teammates: mates.map((m) => ({ name: m.name.trim(), rollNo: m.rollNo.trim() })) } : {});
    } catch (err) {
      setErrors(err.details || {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      title={event.isTeam ? 'Register your team' : 'Confirm registration'}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="register-form" className="btn-primary" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />}
            {event.isFree ? 'Confirm registration' : `Pay ${fmtMoney(event.fee)} & register`}
          </button>
        </>
      }
    >
      <form id="register-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="rounded-xl bg-violet-500/10 p-4 text-sm">
          <p className="font-display text-base font-bold">{event.title}</p>
          <p className="mt-1 text-slate-600 dark:text-slate-300">
            {fmtDate(event.startTime)} · {fmtRange(event.startTime, event.endTime)} · {event.venue}
          </p>
          <p className="mt-1 text-slate-600 dark:text-slate-300">{teamLabel(event)} · {event.spotsLeft} spots left</p>
        </div>

        {formError && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:text-rose-300">
            {formError}
          </div>
        )}

        {event.isTeam && (
          <>
            <Field label="Team name" error={errors.teamName} hint="Optional – defaults to your first name's team.">
              {(p) => <input {...p} value={teamName} onChange={(e) => setTeamName(e.target.value)} maxLength={40} placeholder="Byte Rangers" />}
            </Field>
            <p className="text-sm font-semibold">
              Team leader: <span className="font-normal">{user.name} ({user.rollNo})</span>
            </p>
            {mates.map((m, i) => (
              <div key={i} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
                <Field label={`Teammate ${i + 1} name`} error={errors[`teammates.${i}.name`]}>
                  {(p) => <input {...p} value={m.name} onChange={(e) => setMate(i, 'name', e.target.value)} />}
                </Field>
                <Field label="Roll number" error={errors[`teammates.${i}.rollNo`]}>
                  {(p) => <input {...p} value={m.rollNo} onChange={(e) => setMate(i, 'rollNo', e.target.value)} />}
                </Field>
                {mates.length > 1 && (
                  <button type="button" className="btn-ghost btn-sm sm:mt-7" onClick={() => setMates((x) => x.filter((_, j) => j !== i))} aria-label={`Remove teammate ${i + 1}`}>
                    ✕
                  </button>
                )}
              </div>
            ))}
            {errors.teammates && <p className="field-error">{errors.teammates}</p>}
            {mates.length < maxMates && (
              <button type="button" className="btn-secondary btn-sm" onClick={() => setMates((m) => [...m, blank()])}>
                + Add teammate ({mates.length + 1}/{maxMates})
              </button>
            )}
          </>
        )}

        {!event.isFree && (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-800 dark:text-amber-200">
            💳 Fee: <b>{fmtMoney(event.fee)}</b>{event.isTeam ? ' per team' : ''}. This is a demo – no real payment is taken; the fee is recorded as paid.
          </p>
        )}
      </form>
    </Modal>
  );
}
