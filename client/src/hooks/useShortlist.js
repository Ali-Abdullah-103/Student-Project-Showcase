import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";

// Shortlist of saved project ids.
//  - Logged in: stored on the account (server), so it follows the user and is private to them.
//  - Visitor: kept in this browser (localStorage) and moved onto the account at the next login.
const KEY = "sps-saved-v3";

function readLocal() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeLocal(ids) {
  try {
    if (ids.length) localStorage.setItem(KEY, JSON.stringify(ids));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked – keep in memory only */
  }
}

export function useShortlist(user, checking, toast) {
  const [ids, setIds] = useState(readLocal);
  const [syncing, setSyncing] = useState(false);
  const userId = user?.id || null;
  const idsRef = useRef(ids);
  idsRef.current = ids;

  // Switch source whenever the logged-in account changes.
  useEffect(() => {
    if (checking) return undefined;
    if (!userId) {
      setIds(readLocal());
      return undefined;
    }
    let cancelled = false;
    setSyncing(true);
    const local = readLocal();
    const load = local.length ? api("/shortlist/merge", { method: "POST", body: { ids: local } }) : api("/shortlist");
    load
      .then((d) => {
        if (cancelled) return;
        if (local.length) writeLocal([]); // now saved on the account
        setIds(d.ids);
      })
      .catch(() => !cancelled && toast?.("Could not load your shortlist.", "error"))
      .finally(() => !cancelled && setSyncing(false));
    return () => {
      cancelled = true;
    };
  }, [userId, checking, toast]);

  // Visitors: keep other tabs in sync.
  useEffect(() => {
    if (userId) return undefined;
    const onStorage = (e) => e.key === KEY && setIds(readLocal());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [userId]);

  const save = useCallback(
    (id, add) => {
      const before = idsRef.current;
      const next = add ? (before.includes(id) ? before : [...before, id]) : before.filter((x) => x !== id);
      setIds(next); // optimistic
      if (!userId) {
        writeLocal(next);
        return;
      }
      api(`/shortlist/${id}`, { method: add ? "PUT" : "DELETE" })
        .then((d) => setIds(d.ids))
        .catch((err) => {
          setIds(before);
          toast?.(err.message || "Could not update your shortlist.", "error");
        });
    },
    [userId, toast]
  );

  const toggle = useCallback((id) => save(id, !idsRef.current.includes(id)), [save]);
  const remove = useCallback((id) => save(id, false), [save]);
  return { ids, has: (id) => ids.includes(id), toggle, remove, syncing, onAccount: Boolean(userId) };
}
