"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/pet";

export interface HomeBanner {
  id: string;
  title: string;
  href: string | null;
  src: string;
}

/** School banners: swipe sideways; advances every 6 s unless motion is reduced or the student is interacting. */
export function BannerCarousel({ banners }: { banners: HomeBanner[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: reduced ? "auto" : "smooth" });
  };
  useEffect(() => {
    if (reduced || paused || banners.length < 2) return;
    const t = window.setInterval(() => go((index + 1) % banners.length), 6000);
    return () => window.clearInterval(t);
  });

  if (!banners.length) return null;
  return (
    <section className="section banners" aria-roledescription="carousel" aria-label="School banners" data-testid="banners" onPointerDown={() => setPaused(true)} onFocusCapture={() => setPaused(true)}>
      <div className="banner-track" ref={track} onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {banners.map((b, i) => {
          // eslint-disable-next-line @next/next/no-img-element
          const img = <img src={b.src} alt={b.title} loading={i === 0 ? "eager" : "lazy"} decoding="async" />;
          return (
            <div key={b.id} className="banner-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${banners.length}`} data-testid="banner-slide">
              {b.href ? <Link href={b.href} className="banner-frame">{img}</Link> : <div className="banner-frame">{img}</div>}
            </div>
          );
        })}
      </div>
      {banners.length > 1 && (
        <div className="banner-dots">
          {banners.map((b, i) => (
            <button key={b.id} type="button" aria-label={`Show banner ${i + 1}`} aria-current={i === index ? "true" : undefined} onClick={() => { setPaused(true); go(i); }} />
          ))}
        </div>
      )}
    </section>
  );
}
