import { Link } from 'react-router-dom';
import { categoryStyle } from '../lib/categories.js';
import { fmtDate, fmtMoney, fmtRange, teamLabel } from '../lib/format.js';
import { CategoryChip, ProgressBar, Spinner, StatusBadge } from './ui.jsx';

export default function EventCard({ event, user, busy, onRegister }) {
  const style = categoryStyle(event.category);
  const isStudent = user && user.role === 'student';

  let action;
  if (event.status === 'Completed') {
    action = event.hasResults ? (
      <Link to="/leaderboard" className="btn-secondary w-full">🏆 View results</Link>
    ) : (
      <button type="button" className="btn-secondary w-full" disabled>Event completed</button>
    );
  } else if (event.myRegistrationId) {
    action = <Link to="/my" className="btn-secondary w-full">✅ Registered · View pass</Link>;
  } else if (user && !isStudent) {
    action = <button type="button" className="btn-secondary w-full" disabled>Organiser view</button>;
  } else if (event.status === 'Closed') {
    action = (
      <button type="button" className="btn-secondary w-full" disabled>
        {event.spotsLeft === 0 ? 'Event full' : 'Registration closed'}
      </button>
    );
  } else {
    const label = !user ? 'Log in to register' : event.isTeam ? 'Register team' : event.isFree ? 'Register now' : `Pay ${fmtMoney(event.fee)} & register`;
    action = (
      <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => onRegister(event)}>
        {busy && <Spinner className="h-4 w-4" />}
        {label}
      </button>
    );
  }

  return (
    <article className="card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className={`h-1.5 bg-linear-to-r ${style.bar}`} />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <CategoryChip category={event.category} />
          <StatusBadge status={event.status} />
        </div>
        <h3 className="font-display text-lg font-bold leading-snug">{event.title}</h3>
        <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-400">{event.description || 'Details coming soon.'}</p>
        <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-300">
          <li>📅 {fmtDate(event.startTime)} · {fmtRange(event.startTime, event.endTime)}</li>
          <li>📍 {event.venue}</li>
          <li>👥 {teamLabel(event)} · 💰 {fmtMoney(event.fee)}{event.fee > 0 && event.isTeam ? ' per team' : ''}</li>
        </ul>
        <div className="mt-auto pt-1">
          <div className="mb-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{event.registered} / {event.capacity} participants</span>
            <span>{event.spotsLeft} left</span>
          </div>
          <ProgressBar value={event.registered} max={event.capacity} />
        </div>
      </div>
      <div className="p-5 pt-0">{action}</div>
    </article>
  );
}
