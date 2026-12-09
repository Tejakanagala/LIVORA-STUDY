"use client";
import { useSyncExternalStore } from "react";

// Device-local persistence for the demo, namespaced per signed-in student so
// two demo accounts on one device never mix data. Each collection is its own
// key so it can move to a backend table without touching the others.

const ROOT = "livora:v1:";
let ns = `${ROOT}anon:`;
const EVENT = "livora:change";
const cache = new Map<string, { raw: string | null; value: unknown }>();

/** Called by the app shell with the signed-in student's id before any reads. */
export function setStudentNamespace(studentId: string) {
  const next = `${ROOT}${studentId}:`;
  if (next !== ns) {
    ns = next;
    cache.clear();
  }
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(ns + key);
  } catch {
    return null;
  }
}

export function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  const raw = safeGet(key);
  const hit = cache.get(ns + key);
  if (hit && hit.raw === raw) return (hit.value as T) ?? fallback;
  let value: T = fallback;
  if (raw) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  cache.set(ns + key, { raw, value });
  return value;
}

export function write<T>(key: string, value: T) {
  const raw = JSON.stringify(value);
  try {
    window.localStorage.setItem(ns + key, raw);
  } catch {
    /* quota or privacy mode: keep in memory for this session */
  }
  cache.set(ns + key, { raw, value });
  window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
}

export function update<T>(key: string, fallback: T, fn: (current: T) => T) {
  write(key, fn(read(key, fallback)));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith(ROOT)) cb();
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Subscribe a component to one collection. Returns `undefined` until hydrated on the client. */
export function useCollection<T>(key: string, fallback: T): T | undefined {
  return useSyncExternalStore(subscribe, () => read<T>(key, fallback), () => undefined);
}

const noopSubscribe = () => () => {};
export function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/** Erase this student's demo data on this device. */
export function resetStudentData() {
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(ns))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
  cache.clear();
  window.dispatchEvent(new CustomEvent(EVENT, { detail: "*" }));
}
