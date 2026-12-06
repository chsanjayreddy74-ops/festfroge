import { code39Bars } from '../lib/code39.js';
import { fmtDate, fmtMoney, fmtRange } from '../lib/format.js';

export function Barcode({ value }) {
  const { width, bars } = code39Bars(value);
  return (
    <svg viewBox={`-10 0 ${width + 20} 60`} className="h-16 w-full" role="img" aria-label={`Barcode for ${value}`} fill="#000">
      <rect x="-10" y="0" width={width + 20} height="60" fill="#fff" />
      {bars.map((b, i) => <rect key={i} x={b.x} y="4" width={b.w} height="52" />)}
    </svg>
  );
}

export default function EntryPass({ registration }) {
  const { event, leader, members } = registration;
  return (
    <div id="print-pass" className="mx-auto w-full max-w-sm overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-xl">
      <div className="bg-linear-to-br from-violet-600 via-fuchsia-600 to-amber-500 p-5 text-white">
        <p className="text-[11px] font-bold uppercase tracking-widest opacity-90">FestForge · TechnoVaganza 2026</p>
        <h3 className="mt-1 font-display text-xl font-bold leading-tight">{event.title}</h3>
        <p className="mt-1 text-sm opacity-90">🎟️ Digital entry pass</p>
      </div>
      <div className="space-y-3 p-5 text-sm">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Registration ID</p>
          <p className="font-mono text-2xl font-bold tracking-wider">{registration.regCode}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><p className="text-[11px] font-bold uppercase text-slate-500">Date</p><p className="font-medium">{fmtDate(event.startTime)}</p></div>
          <div><p className="text-[11px] font-bold uppercase text-slate-500">Time</p><p className="font-medium">{fmtRange(event.startTime, event.endTime)}</p></div>
          <div><p className="text-[11px] font-bold uppercase text-slate-500">Venue</p><p className="font-medium">{event.venue}</p></div>
          <div><p className="text-[11px] font-bold uppercase text-slate-500">Fee</p><p className="font-medium">{fmtMoney(registration.amountPaid)} {registration.paymentStatus === 'paid' ? '· paid' : ''}</p></div>
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase text-slate-500">{event.isTeam ? `Team · ${registration.teamName}` : 'Participant'}</p>
          <p className="font-medium">{leader.name} <span className="text-slate-500">({leader.rollNo})</span> · Leader</p>
          {members.map((m) => (
            <p key={m.rollNo} className="font-medium">{m.name} <span className="text-slate-500">({m.rollNo})</span></p>
          ))}
        </div>
        <div className="border-t border-dashed border-slate-300 pt-3">
          <Barcode value={registration.regCode} />
          <p className="mt-1 text-center text-[11px] text-slate-500">Show this pass at the venue · admits {registration.participantCount}</p>
        </div>
      </div>
    </div>
  );
}
