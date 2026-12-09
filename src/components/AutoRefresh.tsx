"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** While server-side generation runs, refresh the page data every few seconds (max ~2 minutes). */
export function AutoRefresh({ active, every = 6000, max = 20 }: { active: boolean; every?: number; max?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    let n = 0;
    const t = window.setInterval(() => {
      if (++n > max) return window.clearInterval(t);
      router.refresh();
    }, every);
    return () => window.clearInterval(t);
  }, [active, every, max, router]);
  return null;
}
