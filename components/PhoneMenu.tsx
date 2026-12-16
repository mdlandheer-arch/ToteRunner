"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { siteConfig } from "@/lib/site-config";

// Phone-only menu (hidden from md up, where the full nav shows). Call lives at the top of
// the panel because a Call button, menu button and Request button don't fit beside the
// logo on 320–360px phones. Closes on link tap, outside tap, Escape, or widening to md.
const LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/events", label: "Events" },
  { href: "/faq", label: "FAQ" },
  { href: "/realtor-referral", label: "Realtors" },
  { href: "/#about", label: "About" },
];

export default function PhoneMenu() {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); button.current?.focus(); }
    };
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const mq = window.matchMedia("(min-width: 48rem)");
    const onWide = () => { if (mq.matches) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    mq.addEventListener("change", onWide);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      mq.removeEventListener("change", onWide);
    };
  }, [open]);

  return (
    <div ref={wrap} className="md:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="phone-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-crate text-crate hover:bg-crate hover:text-paper"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className={`menu-icon h-[1.375rem] w-[1.375rem] overflow-visible${open ? " is-open" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {/* Three lines that fold into an X (see .menu-icon in globals.css). */}
          <path className="menu-l1" d="M4 7h16" />
          <path className="menu-l2" d="M4 12h16" />
          <path className="menu-l3" d="M4 17h16" />
        </svg>
      </button>
      {open && (
        <nav id="phone-menu" aria-label="Site" className="menu-grow absolute inset-x-0 top-full border-b border-line bg-paper px-4 pb-4 pt-2">
          <a
            href={`tel:+1${siteConfig.phone.replace(/\D/g, "")}`}
            onClick={() => setOpen(false)}
            className="mb-1 mt-2 flex min-h-12 items-center justify-center gap-2 rounded-md border-[1.5px] border-crate text-base font-semibold text-crate"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[1.125rem] w-[1.125rem]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
            </svg>
            Call {siteConfig.phone}
          </a>
          <ul>
            {LINKS.map((l, i) => (
              <li key={l.href} className={i < LINKS.length - 1 ? "border-b border-line" : ""}>
                <Link href={l.href} onClick={() => setOpen(false)} className="flex min-h-11 items-center text-base font-medium text-ink">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
