import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, setUnauthorizedHandler } from "../api.js";

const RECHECK_MS = 30 * 1000; // re-check the account at most every 30 s when the tab regains focus

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  // Bumped when a login ends without the user logging out (expired, or the account changed elsewhere).
  const [expiredAt, setExpiredAt] = useState(0);
  const userRef = useRef(null);
  userRef.current = user;
  const lastCheck = useRef(0);

  useEffect(() => {
    api("/auth/me")
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => {
        setChecking(false);
        lastCheck.current = Date.now();
      });
  }, []);

  const expire = useCallback(() => {
    if (!userRef.current) return;
    setUser(null);
    setExpiredAt(Date.now());
  }, []);

  // Any API call answered with 401 means the login cookie is gone or expired.
  useEffect(() => {
    setUnauthorizedHandler(expire);
    return () => setUnauthorizedHandler(null);
  }, [expire]);

  // Returning to the tab: pick up role changes, or notice an expired login.
  useEffect(() => {
    const recheck = () => {
      if (document.visibilityState !== "visible" || !userRef.current) return;
      if (Date.now() - lastCheck.current < RECHECK_MS) return;
      lastCheck.current = Date.now();
      api("/auth/me")
        .then((d) => {
          const cur = userRef.current;
          if (!cur) return;
          if (d.user.id !== cur.id) setUser(d.user);
          else if (d.user.role !== cur.role || d.user.name !== cur.name) setUser(d.user);
        })
        .catch((err) => err.status === 401 && expire());
    };
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("focus", recheck);
    return () => {
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("focus", recheck);
    };
  }, [expire]);

  const login = useCallback(async (email, password) => {
    const d = await api("/auth/login", { method: "POST", body: { email, password } });
    setUser(d.user);
    return d.user;
  }, []);

  const register = useCallback(async (form) => {
    const d = await api("/auth/register", { method: "POST", body: form });
    setUser(d.user);
    return d.user;
  }, []);

  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, checking, expiredAt, login, register, logout, setUser }), [user, checking, expiredAt, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
