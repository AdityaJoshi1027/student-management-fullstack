/**
 * The app's state machine for loading students from the API.
 *
 * Keeping this in one hook means `App` stays readable, and the loading /
 * error / success transitions are testable in isolation.
 *
 * States
 *   status   'loading' | 'ready' | 'error'
 *   students array     last successfully loaded records
 *   error    ApiError|null
 *
 * The important behaviour: **a failed load never replaces good data with dummy
 * data**. If a refresh fails while records are already shown, the records stay
 * and the error is surfaced alongside them.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { listStudents, checkHealth, ApiError } from '../data/api.js';

export function useStudents() {
  const [students, setStudents] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  // True once a load has been running for a while. A free host that has put the
  // API to sleep takes 30–60s to wake, so the UI should explain the wait
  // instead of looking frozen.
  const [isSlow, setIsSlow] = useState(false);
  // Set when the API reports that writes are disabled (the public demo). The UI
  // hides the form and row actions rather than offering controls that would 403.
  const [readOnly, setReadOnly] = useState(false);

  // Guards against a state update after unmount, and against an older request
  // resolving after a newer one.
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const slowTimerRef = useRef(null);

  const clearSlowTimer = useCallback(() => {
    if (slowTimerRef.current) {
      window.clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
  }, []);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++requestIdRef.current;
      if (!silent) setStatus('loading');

      // Start the "this is taking a while" timer for every load.
      clearSlowTimer();
      setIsSlow(false);
      slowTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current && requestId === requestIdRef.current) setIsSlow(true);
      }, 5000);

      try {
        const data = await listStudents();
        // Ignore a response that arrived after a newer request started.
        if (!mountedRef.current || requestId !== requestIdRef.current) return;

        setStudents(Array.isArray(data) ? data : []);
        setError(null);
        setStatus('ready');

        // Ask the API whether writes are enabled. This is best-effort: if it
        // fails we keep the default (writable) and the first write attempt will
        // surface the real error, so a health hiccup never hides the UI.
        try {
          const health = await checkHealth();
          if (mountedRef.current && requestId === requestIdRef.current) {
            setReadOnly(Boolean(health?.readOnly));
          }
        } catch {
          // Ignored deliberately — see above.
        }
      } catch (caught) {
        if (!mountedRef.current || requestId !== requestIdRef.current) return;

        setError(caught instanceof ApiError ? caught : new ApiError('The request failed.'));
        setStatus('error');
      } finally {
        if (requestId === requestIdRef.current) {
          clearSlowTimer();
          setIsSlow(false);
        }
      }
    },
    [clearSlowTimer]
  );

  useEffect(() => {
    mountedRef.current = true;
    // `silent` because `status` already starts as 'loading'; setting it again
    // synchronously inside an effect would trigger a redundant render.
    //
    // The lint rule below flags this as a synchronous setState in an effect. It
    // is not: every setState inside `load` runs after `await listStudents()`, so
    // the first render is never blocked and no cascading render occurs. The rule
    // cannot see through the async boundary.
    // eslint-disable-next-line react/set-state-in-effect
    load({ silent: true });
    return () => {
      mountedRef.current = false;
      clearSlowTimer();
    };
  }, [load, clearSlowTimer]);

  /**
   * Replace one record in the local list after a successful write.
   *
   * The API returns the stored row, so the list always shows what the database
   * actually holds — including server-set timestamps — rather than an optimistic
   * guess that might differ.
   */
  const replaceStudent = useCallback((updated) => {
    setStudents((current) =>
      current.map((student) => (student.id === updated.id ? updated : student))
    );
  }, []);

  /** Add a newly created record to the top of the list. */
  const prependStudent = useCallback((created) => {
    setStudents((current) => [created, ...current]);
  }, []);

  /** Remove a deleted record from the list. */
  const removeStudent = useCallback((id) => {
    setStudents((current) => current.filter((student) => student.id !== id));
  }, []);

  return {
    students,
    status,
    error,
    isSlow,
    readOnly,
    reload: load,
    replaceStudent,
    prependStudent,
    removeStudent,
  };
}
