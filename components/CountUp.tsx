"use client";

import { useEffect, useRef, useState } from "react";

// Counts from the previous amount to the new one (about 0.45s, ease-out), in place of
// the old yellow flash. Screen readers get only the final amount. Reduced motion: jumps.
export default function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const raf = useRef(0);

  useEffect(() => {
    const start = from.current;
    from.current = value;
    cancelAnimationFrame(raf.current);
    if (start === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      raf.current = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(raf.current);
    }
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 450);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(k < 1 ? start + (value - start) * e : value);
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value]);

  return (
    <span className={className}>
      <span aria-hidden="true">${shown.toFixed(2)}</span>
      <span className="sr-only">${value.toFixed(2)}</span>
    </span>
  );
}
