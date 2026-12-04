"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/i18n/LocaleProvider";
import { fetchPublicHealth } from "@/features/public-site/api";

type HealthState = "checking" | "online" | "degraded" | "offline";

export function PublicApiStatus() {
  const { t } = useLocale();
  const [state, setState] = useState<HealthState>("checking");

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const response = await fetchPublicHealth();
        if (active) setState(response.status);
      } catch {
        if (active) setState("offline");
      }
    };
    void check();
    const interval = window.setInterval(() => void check(), 60_000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  const classes = state === "online"
    ? "border-success/20 bg-success-soft text-success"
    : state === "offline"
      ? "border-danger/20 bg-danger-soft text-danger"
      : "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300";

  return <span role="status" className={`inline-flex items-center gap-2 rounded-pill border px-3 py-1.5 text-xs font-bold ${classes}`}><span className={`size-2 rounded-full ${state === "online" ? "bg-success" : state === "offline" ? "bg-danger" : state === "degraded" ? "bg-amber-500" : "animate-pulse bg-amber-500"}`} />{t(state === "online" ? "API online" : state === "offline" ? "API offline" : state === "degraded" ? "API degraded" : "Checking API...")}</span>;
}
