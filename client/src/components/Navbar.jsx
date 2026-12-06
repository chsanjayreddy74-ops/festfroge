import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useTheme } from '../theme.jsx';
import { useInstallPrompt } from '../lib/pwa.js';

const LINKS = {
  guest: [
    { to: '/events', label: 'Events' },
    { to: '/schedule', label: 'Schedule' },
    { to: '/leaderboard', label: 'Leaderboard' },
  ],
  student: [
    { to: '/events', label: 'Events' },
    { to: '/schedule', label: 'Schedule' },
    { to: '/my', label: 'My Registrations' },
    { to: '/leaderboard', label: 'Leaderboard' },
  ],
  organiser: [
    { to: '/organiser', label: 'Dashboard', end: true },
    { to: '/organiser/events', label: 'Manage Events' },
    { to: '/organiser/results', label: 'Publish Results' },
    { to: '/schedule', label: 'Schedule' },
    { to: '/leaderboard', label: 'Leaderboard' },
  ],
};

const linkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive
      ? 'bg-violet-600/10 text-violet-700 dark:bg-white/10 dark:text-white'
      : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { canInstall, install } = useInstallPrompt();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const links = LINKS[user ? user.role : 'guest'];
  const close = () => setOpen(false);

  const doLogout = () => {
    close();
    logout();
    navigate('/events');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-lg dark:border-white/10 dark:bg-slate-950/70">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2" onClick={close}>
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-linear-to-br from-violet-600 to-fuchsia-600 text-lg shadow-lg shadow-violet-600/30" aria-hidden="true">
            🔥
          </span>
          <span className="font-display text-xl font-bold tracking-tight">FestForge</span>
          <span className="hidden rounded-full bg-fuchsia-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-fuchsia-700 ring-1 ring-inset ring-fuchsia-500/30 dark:text-fuchsia-300 lg:inline">
            TechnoVaganza 2026
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {canInstall && (
            <button
              type="button"
              onClick={install}
              className="btn-secondary btn-sm hidden sm:inline-flex"
              title="Install FestForge as an app"
            >
              Install App
            </button>
          )}
          <button
            type="button"
            onClick={toggle}
            className="btn-ghost h-10 w-10 !p-0 text-lg"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            <span aria-hidden="true">{theme === 'dark' ? '☀️' : '🌙'}</span>
          </button>

          {user ? (
            <div className="hidden items-center gap-3 md:flex">
              <div className="text-right leading-tight">
                <p className="max-w-[10rem] truncate text-sm font-semibold">{user.name}</p>
                <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {user.role === 'organiser' ? 'Organiser' : user.rollNo}
                </p>
              </div>
              <button type="button" className="btn-secondary btn-sm" onClick={doLogout}>
                Log out
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link to="/login" className="btn-ghost btn-sm">
                Log in
              </Link>
              <Link to="/register" className="btn-primary btn-sm">
                Sign up
              </Link>
            </div>
          )}

          <button
            type="button"
            className="btn-ghost h-10 w-10 !p-0 text-lg md:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label="Toggle menu"
          >
            <span aria-hidden="true">{open ? '✕' : '☰'}</span>
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-menu" className="border-t border-slate-200 bg-white px-4 py-3 dark:border-white/10 dark:bg-slate-950 md:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-1">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkClass} onClick={close}>
                {l.label}
              </NavLink>
            ))}
          </div>
          <div className="mt-3 border-t border-slate-200 pt-3 dark:border-white/10">
            {canInstall && (
              <button
                type="button"
                className="btn-secondary mb-2 w-full"
                onClick={() => {
                  close();
                  install();
                }}
              >
                Install FestForge App
              </button>
            )}
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-sm font-semibold">{user.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{user.role === 'organiser' ? 'Organiser' : user.rollNo}</p>
                </div>
                <button type="button" className="btn-secondary btn-sm" onClick={doLogout}>
                  Log out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" className="btn-secondary" onClick={close}>
                  Log in
                </Link>
                <Link to="/register" className="btn-primary" onClick={close}>
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
