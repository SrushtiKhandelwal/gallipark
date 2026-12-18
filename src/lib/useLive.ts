"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Fetch JSON and re-fetch every `intervalMs` (default 15 s) while the tab is visible.
 * Returns { data, error, loading, refresh }. Pass url = null to pause.
 */
export function useLive<T>(url: string | null, intervalMs = 15000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url);
  const urlRef = useRef(url);
  useEffect(() => {
    urlRef.current = url;
  }, [url]);

  const refresh = useCallback(async () => {
    const u = urlRef.current;
    if (!u) return;
    try {
      const res = await fetch(u, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? `Request failed (${res.status})`);
      if (urlRef.current === u) {
        setData(json as T);
        setError(null);
      }
    } catch (e) {
      if (urlRef.current === u) setError(navigator.onLine ? (e as Error).message : "offline");
    } finally {
      if (urlRef.current === u) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!url) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show loading state when the URL changes
    setLoading(true);
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, intervalMs);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url, intervalMs, refresh]);

  return { data, error, loading, refresh };
}
