import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

/** Loads a GET endpoint and exposes { data, loading, error, reload }. Cancels stale requests. */
export function useApi(path, { skip = false } = {}) {
  // Responses depend on who is logged in (likes, edit/delete rights, hidden projects),
  // so reload whenever the account or its role changes.
  const { user, checking } = useAuth();
  const who = checking ? null : user ? `${user.id}:${user.role}` : "guest";
  const [state, setState] = useState({ data: null, loading: !skip, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (skip || !path || who === null) return undefined;
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path, { signal: ctrl.signal })
      .then((d) => setState({ data: d, loading: false, error: null }))
      .catch((err) => {
        if (err.name !== "AbortError") setState({ data: null, loading: false, error: err });
      });
    return () => ctrl.abort();
  }, [path, skip, tick, who]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload, setData: (fn) => setState((s) => ({ ...s, data: typeof fn === "function" ? fn(s.data) : fn })) };
}
