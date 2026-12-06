import { useEffect, useState } from "react";

/** 24-hour `HH:mm` in the terminal's local time zone. */
export function formatClockTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/**
 * Display-only wall clock for workspace headers. Re-renders at the start of each minute.
 * Never use this value for business dates or financial records.
 */
export function useClock(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timeoutId: number | undefined;
    const schedule = () => {
      const current = new Date();
      const msToNextMinute = 60_000 - (current.getSeconds() * 1000 + current.getMilliseconds());
      timeoutId = window.setTimeout(() => {
        setNow(new Date());
        schedule();
      }, msToNextMinute);
    };
    schedule();
    return () => {
      window.clearTimeout(timeoutId);
    };
  }, []);

  return now;
}
