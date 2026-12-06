import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads data with loading / error state.
 *   const { data, error, loading, reload } = useResource(() => api.get('/events'), []);
 * reload({ silent: true }) refreshes without flipping `loading` (used for polling).
 */
export function useResource(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const silentRef = useRef(false);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    let alive = true;
    const silent = silentRef.current;
    silentRef.current = false;
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    loaderRef
      .current()
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState((s) => ({ data: silent ? s.data : null, error: silent ? s.error : error, loading: false })));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps]);

  const reload = useCallback((opts = {}) => {
    silentRef.current = Boolean(opts.silent);
    setTick((t) => t + 1);
  }, []);

  return { ...state, reload };
}

/** Re-renders every `ms` so countdowns stay fresh. */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Sets document.title for the page. */
export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · FestForge` : 'FestForge – TechnoVaganza 2026';
  }, [title]);
}
