/* سياق الجلسة — يقرأ /api/auth/me مرة واحدة عند الإقلاع */
import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "./api.js";

const SessionCtx = createContext({ user: null, loading: true, refresh: () => {}, logout: () => {} });

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const j = await api("/api/auth");
      setUser(j.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try { await api("/api/auth?op=logout", { method: "POST", body: {} }); } catch {}
    setUser(null);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return <SessionCtx.Provider value={{ user, loading, refresh, logout }}>{children}</SessionCtx.Provider>;
}

export const useSession = () => useContext(SessionCtx);
