"use client";

import { useEffect, useState } from "react";

/** Current time in ms, refreshed every `everyMs`. 0 until mounted (keeps render pure). */
export function useNow(everyMs = 30000) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start the clock after mount
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}
