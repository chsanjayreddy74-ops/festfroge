import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

const STYLES = {
  success: { icon: '✅', ring: 'border-emerald-500/40' },
  error: { icon: '⛔', ring: 'border-rose-500/50' },
  warning: { icon: '⚠️', ring: 'border-amber-500/50' },
  info: { icon: '💬', ring: 'border-violet-500/40' },
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const nextId = useRef(0);

  const remove = useCallback((id) => setItems((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (type, message, duration) => {
      const id = ++nextId.current;
      setItems((list) => [...list.slice(-3), { id, type, message }]);
      if (duration) setTimeout(() => remove(id), duration);
    },
    [remove],
  );

  // Stable object so it can safely be used in effect dependency lists.
  const toast = useMemo(
    () => ({
      success: (m) => push('success', m, 4000),
      info: (m) => push('info', m, 4500),
      warning: (m) => push('warning', m, 7000),
      error: (m) => push('error', m, 6500),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3 sm:inset-x-auto sm:right-4 sm:top-4 sm:items-end"
        aria-live="polite"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex w-full max-w-sm animate-slide-in items-start gap-3 rounded-2xl border bg-white px-4 py-3 text-sm shadow-xl dark:bg-slate-900 ${STYLES[t.type].ring}`}
          >
            <span aria-hidden="true">{STYLES[t.type].icon}</span>
            <p className="flex-1 text-slate-800 dark:text-slate-100">{t.message}</p>
            <button
              type="button"
              onClick={() => remove(t.id)}
              className="-mr-1 cursor-pointer rounded-md px-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
