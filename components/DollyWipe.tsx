"use client";

import { useEffect, useRef } from "react";

// Decorative headline swap: a dolly with two stacked totes rolls across and the
// next phrase appears behind it. aria-hidden on purpose: the real heading is the
// h1 below. Reduced motion shows one still phrase. Pauses when off screen.
const PHRASES = ["Moving soon?", "We got you.", "Need totes?", "We got you."];
const PERIOD = 3.6; // seconds per pass, including the pause
const ROLL = 2.2; // seconds the dolly is moving

const TOTE = (
  <>
    <path d="M9,28L61,28Q64,28 63.25,30.9L58.25,50.1Q57.5,53 54.5,53L15.5,53Q12.5,53 11.75,50.1L6.75,30.9Q6,28 9,28Z" fill="#14211C" />
    <path d="M17,33L53,33L51,46L19,46Z" fill="#1B2620" />
    <rect x="3" y="18" width="64" height="10" rx="3" fill="#F5A524" />
  </>
);

export default function DollyWipe() {
  const box = useRef<HTMLDivElement>(null);
  const oldRef = useRef<HTMLSpanElement>(null);
  const newRef = useRef<HTMLSpanElement>(null);
  const dolly = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current, o = oldRef.current, n = newRef.current, d = dolly.current;
    if (!el || !o || !n || !d) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const set = (s: HTMLSpanElement, i: number) => {
      const k = i % PHRASES.length;
      if (s.dataset.k !== String(k)) {
        s.dataset.k = String(k);
        s.textContent = PHRASES[k];
        s.style.color = k % 2 ? "#1F7A55" : "#14211C";
      }
    };
    // Ease-in-out: the dolly picks up speed, rolls, then slows to a stop, like being pushed.
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let raf = 0, visible = true, start = performance.now(), pausedAt = 0;

    const frame = (now: number) => {
      raf = 0;
      if (!visible) return;
      const W = el.clientWidth, DW = d.offsetWidth, t = (now - start) / 1000;
      const k = Math.floor(t / PERIOD), p = ease(Math.min(1, (t % PERIOD) / ROLL));
      const x = -DW + (W + 2 * DW) * p; // leading edge of the dolly
      set(o, k); set(n, k + 1);
      o.style.clipPath = `inset(0 0 0 ${Math.max(0, x)}px)`;
      n.style.clipPath = `inset(0 ${Math.max(0, W - x)}px 0 0)`;
      d.style.transform = `translateX(${x - DW}px)`;
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!visible) { pausedAt = performance.now(); return; }
      if (pausedAt) { start += performance.now() - pausedAt; pausedAt = 0; }
      if (!raf) raf = requestAnimationFrame(frame);
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  const word = "absolute inset-x-0 top-0 mt-6 whitespace-nowrap text-center text-3xl font-extrabold uppercase leading-none tracking-tight md:mt-16 md:text-[2.75rem]";
  return (
    <div ref={box} aria-hidden="true" className="relative h-[5.5rem] overflow-hidden md:h-56">
      <span ref={oldRef} className={`${word} text-ink`}>{PHRASES[0]}</span>
      <span ref={newRef} className={word} style={{ clipPath: "inset(0 100% 0 0)" }} />
      <div ref={dolly} className="absolute bottom-0 left-0 w-[4.5rem] motion-reduce:hidden md:bottom-10 md:w-28" style={{ transform: "translateX(-200%)" }}>
        <svg viewBox="0 0 86 104" className="block h-auto w-full">
          <g transform="translate(6,-14)">{TOTE}</g>
          <g transform="translate(6,12)">{TOTE}</g>
          <rect x="4" y="66" width="74" height="6" rx="2" fill="#1F7A55" />
          <rect x="74" y="20" width="5" height="52" rx="2" fill="#1F7A55" />
          <circle cx="16" cy="80" r="7" fill="#14211C" /><circle cx="64" cy="80" r="7" fill="#14211C" />
          <circle cx="16" cy="80" r="2.5" fill="#F5A524" /><circle cx="64" cy="80" r="2.5" fill="#F5A524" />
        </svg>
      </div>
    </div>
  );
}
