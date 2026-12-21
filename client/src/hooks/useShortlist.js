import { useCallback, useEffect, useState } from "react";

// The shortlist is a non-sensitive preference (project ids only), kept in localStorage as in A1/A2.
const KEY = "sps-saved-v3";

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function useShortlist() {
  const [ids, setIds] = useState(read);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(ids));
    } catch {
      /* storage blocked – keep in memory only */
    }
  }, [ids]);

  // keep several tabs in sync
  useEffect(() => {
    const onStorage = (e) => e.key === KEY && setIds(read());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const toggle = useCallback((id) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])), []);
  const remove = useCallback((id) => setIds((cur) => cur.filter((x) => x !== id)), []);
  return { ids, has: (id) => ids.includes(id), toggle, remove };
}
