// Full class strings (not built dynamically) so Tailwind can see them.
export const CATEGORY_STYLES = {
  Technical: {
    emoji: '💻',
    bar: 'from-sky-500 to-cyan-400',
    dot: 'bg-sky-500',
    chip: 'bg-sky-500/10 text-sky-700 ring-sky-500/30 dark:text-sky-300',
    fill: 'bg-sky-500',
  },
  Cultural: {
    emoji: '🎭',
    bar: 'from-fuchsia-500 to-pink-400',
    dot: 'bg-fuchsia-500',
    chip: 'bg-fuchsia-500/10 text-fuchsia-700 ring-fuchsia-500/30 dark:text-fuchsia-300',
    fill: 'bg-fuchsia-500',
  },
  Sports: {
    emoji: '🏅',
    bar: 'from-emerald-500 to-lime-400',
    dot: 'bg-emerald-500',
    chip: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300',
    fill: 'bg-emerald-500',
  },
  Gaming: {
    emoji: '🎮',
    bar: 'from-violet-500 to-indigo-400',
    dot: 'bg-violet-500',
    chip: 'bg-violet-500/10 text-violet-700 ring-violet-500/30 dark:text-violet-300',
    fill: 'bg-violet-500',
  },
};

export const categoryStyle = (c) =>
  CATEGORY_STYLES[c] || { emoji: '🎉', bar: 'from-slate-500 to-slate-400', dot: 'bg-slate-500', chip: 'bg-slate-500/10 text-slate-700 ring-slate-500/30 dark:text-slate-300', fill: 'bg-slate-500' };

export const STATUS_STYLES = {
  Open: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300',
  'Filling Fast': 'bg-amber-500/15 text-amber-700 ring-amber-500/40 dark:text-amber-300',
  Closed: 'bg-rose-500/10 text-rose-700 ring-rose-500/30 dark:text-rose-300',
  Completed: 'bg-slate-500/10 text-slate-600 ring-slate-500/30 dark:text-slate-300',
};

export const CATEGORIES_FALLBACK = ['Technical', 'Cultural', 'Sports', 'Gaming'];
