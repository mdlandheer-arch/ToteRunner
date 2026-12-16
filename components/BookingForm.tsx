"use client";

import RollNumber from "@/components/RollNumber";
import CountUp from "@/components/CountUp";
import { Fragment, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { packages, bookablePackages, eventPackage, addOns, siteConfig, customPackage } from "@/lib/site-config";
import { customQuote, clampTotes } from "@/lib/pricing";
import { BUILD_EVENT } from "@/components/CustomPackageBuilder";
import { lookupZip, nearestHub, calculateDeliveryFee, type ZipInfo } from "@/lib/geo";
import Spinner from "@/components/Spinner";
import DateRangePicker from "@/components/DateRangePicker";
import AddressAutocomplete, { type ParsedAddress } from "@/components/AddressAutocomplete";
import { promoDiscount, type AppliedPromo } from "@/lib/promo";

type FormState = {
  name: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  deliveryDate: string;
  pickupDate: string;
  packageId: string;
  notes: string;
  // Pickup is often the new home, so it's captured separately when it differs.
  pickupStreet: string;
  pickupCity: string;
  pickupState: string;
  pickupZip: string;
  honeypot: string; // hidden field — bots tend to fill every input
};

const initialState: FormState = {
  name: "",
  email: "",
  phone: "",
  street: "",
  city: "",
  state: "",
  zip: "",
  deliveryDate: "",
  pickupDate: "",
  packageId: packages[1]?.id ?? packages[0].id,
  notes: "",
  pickupStreet: "",
  pickupCity: "",
  pickupState: "",
  pickupZip: "",
  honeypot: "",
};

type ZipStatus = "idle" | "checking" | "verified" | "not-found";

// Order matches the page top-to-bottom, so the first error here is the first
// one the person meets when we scroll/focus to it.
const FIELD_ORDER = [
  "name", "email", "phone", "street", "zip", "city", "state",
  "deliveryDate", "pickupDate",
  "pickupStreet", "pickupZip", "pickupCity", "pickupState", "customTotes", "agreed",
] as const;

// yyyy-mm-dd plus n days, in UTC so daylight-saving shifts can't move the date.
function addDays(dateStr: string, n: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// Every message says what's wrong AND how to fix it.
// customTotes is null unless "Build your own package" is selected.
function computeErrors(
  form: FormState,
  zipStatus: ZipStatus,
  agreed: boolean,
  customTotes: number | null = null
): Record<string, string> {
  const e: Record<string, string> = {};
  const phoneDigits = form.phone.replace(/\D/g, "");

  if (form.name.trim().length < 2) e.name = "Enter your full name so we know who to look for at delivery.";

  if (!form.email.trim()) e.email = "Enter your email. We'll send your confirmation there.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
    e.email = "That email looks incomplete. Use the format name@example.com.";

  if (!form.phone.trim()) e.phone = "Enter a phone number we can call or text about your delivery.";
  else if (!(phoneDigits.length === 10 || (phoneDigits.length === 11 && phoneDigits.startsWith("1"))))
    e.phone = "Enter a 10-digit phone number with area code, like 616-555-0100.";

  if (!form.street.trim()) e.street = "Enter the street address where we should deliver, like 123 Main St.";
  if (!form.city.trim()) e.city = "Enter the city we're delivering to.";
  if (!/^[A-Za-z]{2}$/.test(form.state.trim())) e.state = "Use the 2-letter state code, like MI.";

  if (!/^\d{5}$/.test(form.zip)) e.zip = "Enter a 5-digit zip code, like 49544.";
  else if (zipStatus === "not-found") e.zip = "We couldn't find that zip code. Check it for a typo and try again.";
  else if (zipStatus !== "verified") e.zip = "We're still checking this zip code. Wait a second, then try again.";

  const today = todayISO();
  if (!form.deliveryDate && !form.pickupDate) e.deliveryDate = "Open the calendar, tap your delivery day, then tap your pickup day.";
  else if (!form.deliveryDate) e.deliveryDate = "Pick the day you want the totes delivered.";
  else if (form.deliveryDate < today) e.deliveryDate = "That date has already passed. Pick today or a later date.";

  if (!form.pickupDate) { if (form.deliveryDate) e.pickupDate = "Now tap the day you want the empty totes picked up."; }
  else if (form.deliveryDate && form.pickupDate < form.deliveryDate)
    e.pickupDate = `Pickup can't be before delivery. Pick ${formatDate(form.deliveryDate)} or later.`;

  if (!form.pickupStreet.trim()) e.pickupStreet = "Enter the street address for pickup. Tap \"Same as delivery address\" if it's the same.";
  if (!form.pickupCity.trim()) e.pickupCity = "Enter the pickup city.";
  if (!/^[A-Za-z]{2}$/.test(form.pickupState.trim())) e.pickupState = "Use the 2-letter state code, like MI.";
  if (!/^\d{5}$/.test(form.pickupZip)) e.pickupZip = "Enter a 5-digit zip code, like 49544.";

  if (
    customTotes !== null &&
    (!Number.isInteger(customTotes) || customTotes < customPackage.minTotes || customTotes > customPackage.maxTotes)
  )
    e.customTotes = `Enter a tote count between ${customPackage.minTotes} and ${customPackage.maxTotes}.`;

  if (!agreed) e.agreed = "Check this box to confirm you've read the rental agreement, terms, and privacy policy.";
  return e;
}

function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return (
    <p id={`${id}-error`} className="mt-1 text-sm text-red-700">
      {msg}
    </p>
  );
}

export default function BookingForm() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initialState);
  const [addOnQty, setAddOnQty] = useState<Record<string, number>>({});
  // "Build your own package" choices. Weeks only seeds the pickup date; once
  // both dates are set, the dates decide the billed weeks.
  const [customTotes, setCustomTotes] = useState(30);
  const [customWeeks, setCustomWeeks] = useState(2);
  const [agreed, setAgreed] = useState(false);

  // Promo code: checked by /api/promo, re-checked on submit by /api/reserve.
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoChecking, setPromoChecking] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);

  // Errors are derived from what's typed, never stored, so they update as the person
  // fixes a field and nothing they typed is ever cleared. A field's error shows once
  // they leave it (touched) or after the first submit attempt.
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [attempted, setAttempted] = useState(false);
  // Field-specific problem reported by the server; hidden again once that field is edited.
  const [serverField, setServerField] = useState<{ field: string; msg: string; value: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Refs block a second click/Enter in the same tick, before React re-renders
  // the disabled button.
  const submittingRef = useRef(false);
  const skipRollRef = useRef<(() => void) | null>(null);
  // One ID per booking attempt. A retry of the same submit reuses it, so the server
  // and Resend can ignore the duplicate instead of sending two booking emails.
  const requestIdRef = useRef("");
  const promoCheckingRef = useRef(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [sent, setSent] = useState(false);

  const [zipStatus, setZipStatus] = useState<ZipStatus>("idle");
  const [zipInfo, setZipInfo] = useState<ZipInfo | null>(null);
  // Distances are measured to whichever hub is nearest that address, so each
  // leg also carries that hub's free radius — hubs can have different ones.
  const [distanceMiles, setDistanceMiles] = useState<number | null>(null);
  const [distanceRadius, setDistanceRadius] = useState<number>(siteConfig.freeDeliveryRadiusMiles);
  const [pickupDistanceMiles, setPickupDistanceMiles] = useState<number | null>(null);
  const [pickupRadius, setPickupRadius] = useState<number>(siteConfig.freeDeliveryRadiusMiles);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // City/state fill themselves from the zip, but only where the person hasn't typed
  // their own: a field is overwritten only if it's empty or still holds the value we
  // filled in last time. These refs remember what we filled.
  const autoFilled = useRef({ city: "", state: "", pickupCity: "", pickupState: "" });
  const mine = (current: string, auto: string) => current.trim() === "" || current === auto;

  // Verify the zip as the person types (debounced) and auto-fill city/state.
  // This is a live estimate for the person's benefit — the actual delivery
  // fee is always recalculated server-side at checkout, since a client-side
  // number could be tampered with before it reaches the payment step.
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!/^\d{5}$/.test(form.zip)) {
      setZipStatus("idle");
      setZipInfo(null);
      setDistanceMiles(null);
      return;
    }

    setZipStatus("checking");
    debounceRef.current = setTimeout(async () => {
      const customerZip = await lookupZip(form.zip);

      if (!customerZip) {
        setZipStatus("not-found");
        setZipInfo(null);
        setDistanceMiles(null);
        return;
      }

      setZipStatus("verified");
      setZipInfo(customerZip);
      const prev = autoFilled.current;
      autoFilled.current = { ...prev, city: customerZip.city, state: customerZip.stateAbbreviation };
      setForm((f) => ({
        ...f,
        city: mine(f.city, prev.city) ? customerZip.city : f.city,
        state: mine(f.state, prev.state) ? customerZip.stateAbbreviation : f.state,
      }));

      const { hub, miles } = nearestHub(customerZip.latitude, customerZip.longitude);
      setDistanceMiles(miles);
      setDistanceRadius(hub.freeRadiusMiles);
    }, 500);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.zip]);

  // Same lookup for the pickup address, so an out-of-area pickup is priced.
  useEffect(() => {
    if (!/^\d{5}$/.test(form.pickupZip)) {
      setPickupDistanceMiles(null);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const pz = await lookupZip(form.pickupZip);
      if (cancelled || !pz) return;
      const prev = autoFilled.current;
      autoFilled.current = { ...prev, pickupCity: pz.city, pickupState: pz.stateAbbreviation };
      setForm((f) => ({
        ...f,
        pickupCity: mine(f.pickupCity, prev.pickupCity) ? pz.city : f.pickupCity,
        pickupState: mine(f.pickupState, prev.pickupState) ? pz.stateAbbreviation : f.pickupState,
      }));
      const { hub, miles } = nearestHub(pz.latitude, pz.longitude);
      setPickupDistanceMiles(miles);
      setPickupRadius(hub.freeRadiusMiles);
    }, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [form.pickupZip]);

  // Each leg is priced on its own — delivery and pickup are separate trips, so
  // an address outside the free zone costs us the drive either way.
  const deliveryLegFee =
    distanceMiles !== null
      ? calculateDeliveryFee(distanceMiles, distanceRadius, siteConfig.perMileFeeBeyondRadius)
      : 0;
  const pickupLegFee =
    pickupDistanceMiles !== null
      ? calculateDeliveryFee(pickupDistanceMiles, pickupRadius, siteConfig.perMileFeeBeyondRadius)
      : 0;
  const estimatedFee = deliveryLegFee + pickupLegFee;

  // Running total shown as an estimate. The server recalculates it for the
  // owner's email; nothing here is a charge.
  const selectedPackage = bookablePackages.find((p) => p.id === form.packageId);

  // Rental length comes from the dates the customer picked — the dates are the
  // single source of truth, so there's nothing for them to keep in sync. Any
  // time past the package's included period is billed in whole weeks.
  const rentalDays =
    form.deliveryDate && form.pickupDate
      ? Math.max(
          0,
          Math.round(
            (new Date(form.pickupDate).getTime() - new Date(form.deliveryDate).getTime()) /
              86_400_000
          )
        )
      : null;
  const isBuild = form.packageId === "build";
  const includedDays = selectedPackage?.days ?? 14;
  // A custom build is priced in whole weeks, so it never has "extra days".
  const extraDays =
    !isBuild && rentalDays !== null && rentalDays > includedDays ? rentalDays - includedDays : 0;
  const billedWeeks =
    rentalDays !== null && rentalDays > 0 ? Math.max(1, Math.ceil(rentalDays / 7)) : customWeeks;
  const buildQuote = isBuild ? customQuote(customTotes, billedWeeks) : null;
  const basePrice = buildQuote ? buildQuote.price : selectedPackage?.price ?? 0;
  const addOnTotal = Object.entries(addOnQty).reduce((sum, [id, qty]) => {
    const a = addOns.find((x) => x.id === id);
    return a && qty > 0 ? sum + a.price * qty : sum;
  }, 0);
  const extraDaysTotal = (selectedPackage?.dailyRate ?? 0) * extraDays;
  // Promo comes off the base package price only, so it recalculates if the
  // customer switches packages after applying a code.
  const promoSavings = promo && basePrice > 0 ? promoDiscount(promo, basePrice) : 0;
  const subtotalBeforePromo = basePrice + extraDaysTotal + addOnTotal + estimatedFee;
  const estimatedTotal = subtotalBeforePromo - promoSavings;

  async function applyPromo() {
    if (promoCheckingRef.current) return;
    setPromoError(null);
    if (!promoInput.trim()) {
      setPromoError("Enter your promo code first, then tap Apply.");
      return;
    }
    promoCheckingRef.current = true;
    setPromoChecking(true);
    try {
      const res = await fetch("/api/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoInput }),
      });
      const data = await res.json();
      if (data.ok) {
        setPromo(data.promo);
        setPromoInput(data.promo.code);
      } else {
        setPromo(null);
        setPromoError((data.error ?? "That code isn't valid.") + (data.error ? "" : " Check the spelling and try again."));
      }
    } catch {
      setPromoError("Couldn't check that code. Try again.");
    } finally {
      promoCheckingRef.current = false;
      setPromoChecking(false);
    }
  }

  function removePromo() {
    setPromo(null);
    setPromoInput("");
    setPromoError(null);
  }

  // /events links here with ?package=event so the Event Package is preselected.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("package");
    if (wanted && bookablePackages.some((p) => p.id === wanted)) {
      setForm((f) => ({ ...f, packageId: wanted }));
    }
  }, []);

  // The builder in the pricing section hands its choices to this form.
  useEffect(() => {
    function onBuild(e: Event) {
      const d = (e as CustomEvent<{ totes: number; weeks: number; addOnQty: Record<string, number> }>).detail;
      if (!d) return;
      setCustomTotes(clampTotes(d.totes));
      setCustomWeeks(d.weeks);
      setAddOnQty(d.addOnQty ?? {});
      setForm((f) => ({
        ...f,
        packageId: "build",
        pickupDate: f.deliveryDate ? addDays(f.deliveryDate, 7 * d.weeks) : f.pickupDate,
      }));
    }
    window.addEventListener(BUILD_EVENT, onBuild);
    return () => window.removeEventListener(BUILD_EVENT, onBuild);
  }, []);

  const valueOf = (k: string): string => (k === "agreed" ? String(agreed) : (form as Record<string, string>)[k] ?? "");
  const rawErrors = computeErrors(form, zipStatus, agreed, isBuild ? customTotes : null);
  const errors: Record<string, string> = {};
  for (const k of FIELD_ORDER) {
    if (rawErrors[k] && (attempted || touched[k])) errors[k] = rawErrors[k];
  }
  if (serverField && valueOf(serverField.field) === serverField.value && !errors[serverField.field]) {
    errors[serverField.field] = serverField.msg;
  }
  const errorCount = Object.keys(rawErrors).length;

  // Progress toward the finish line: five sections, each done when none of its fields has a problem.
  const sections: string[][] = [
    ["name", "email", "phone"],
    ["street", "zip", "city", "state"],
    ["deliveryDate", "pickupDate"],
    ["pickupStreet", "pickupZip", "pickupCity", "pickupState"],
    ["customTotes", "agreed"],
  ];
  const sectionsDone = sections.filter((keys) => keys.every((k) => !rawErrors[k])).length;
  const showProgress = !submitted && (sectionsDone > 0 && (Object.values(touched).some(Boolean) || form.name !== "" || form.email !== "" || form.phone !== "" || form.street !== "" || form.zip !== "" || form.deliveryDate !== ""));

  // Props every validated control shares: red state, screen-reader link to its message, mark touched on blur.
  // Leaving a field EMPTY doesn't mark it touched: otherwise tapping "Request totes" (which
  // focuses Full name) and then tapping anywhere else shows "Enter your full name" before the
  // person has typed anything. Empty required fields still get flagged on the first submit.
  const fp = (name: string) => ({
    "aria-invalid": errors[name] ? (true as const) : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    onBlur: (e: React.FocusEvent<HTMLElement>) => {
      const v = (e.currentTarget as HTMLInputElement).value;
      if (typeof v === "string" && v.trim() === "") return;
      setTouched((t) => (t[name] ? t : { ...t, [name]: true }));
    },
  });
  const cls = (name: string, extra = "") =>
    `${inputClass}${extra}${errors[name] ? " border-red-600! bg-red-50/40" : ""}`;

  function focusField(name: string) {
    // Both date errors live on the single date-range button, whose id is "deliveryDate".
    const el = document.getElementById(name === "pickupDate" ? "deliveryDate" : name);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus({ preventScroll: true });
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      (el.closest(".fl") ?? el).animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(3px)" }, { transform: "translateX(0)" }],
        { duration: 400 },
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    setServerError(null);
    setServerField(null);
    setAttempted(true);
    const found = computeErrors(form, zipStatus, agreed, isBuild ? customTotes : null);
    const first = FIELD_ORDER.find((k) => found[k]);
    if (first) {
      focusField(first);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const address = `${form.street}, ${form.city}, ${form.state} ${form.zip}`;
      const pickupAddress = `${form.pickupStreet}, ${form.pickupCity}, ${form.pickupState} ${form.pickupZip}`;
      if (!requestIdRef.current) {
        requestIdRef.current =
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      }
      const res = await fetch("/api/reserve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, address, pickupAddress, agreed, addOnQuantities: addOnQty, customTotes, promoCode: promo?.code ?? "", requestId: requestIdRef.current }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.field && (FIELD_ORDER as readonly string[]).includes(data.field)) {
          // The server flagged a specific field: show it there, keep everything typed.
          setServerField({ field: data.field, msg: data.error, value: valueOf(data.field) });
          focusField(data.field);
        } else {
          setServerError(data.error ?? "Something went wrong. Please try again.");
        }
        submittingRef.current = false;
        setSubmitting(false);
        return;
      }
      // Success: hand off to the thank-you page. The button stays disabled meanwhile,
      // so a slow navigation can't turn into a second submission.
      // Success: a tote on a dolly rolls across the button and wipes the text away, then on to the thank-you page.
      // Skipped for people who asked for reduced motion.
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setSent(true);
        // Any tap or key press skips the rest of the roll and goes straight on.
        await new Promise<void>((resolve) => {
          const done = () => {
            clearTimeout(timer);
            window.removeEventListener("pointerdown", done);
            window.removeEventListener("keydown", done);
            skipRollRef.current = null;
            resolve();
          };
          const timer = setTimeout(done, 2150);
          skipRollRef.current = done;
          window.addEventListener("pointerdown", done);
          window.addEventListener("keydown", done);
        });
      }
      setSubmitted(true);
      router.push("/thank-you");
    } catch {
      setServerError("Network error. Please try again.");
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  // min-h-11 = 44px tap target; text-base on phones stops iOS Safari zooming in on focus.
  const inputClass = "mt-1 min-h-11 w-full rounded-md border border-line bg-white px-3 py-2 text-base text-ink focus:border-crate sm:text-sm";
  const labelClass = "text-sm font-medium text-ink/80";
  

  return (
    <section id="booking" className="bg-tint-green">
      <div className="mx-auto max-w-2xl px-5 py-16">
        <h2 className="section-h text-3xl font-bold text-ink">Reserve your totes</h2>
        <p className="mt-2 text-ink/75">Send a request and we&rsquo;ll get back to you within one business day. No payment now.</p>

        {submitted ? (
          // Normally replaced by /thank-you within a moment; the link is a fallback if navigation stalls.
          <div role="status" className="mt-8 rounded-lg border border-crate bg-white/70 p-8 text-center">
            <p className="text-2xl font-bold text-ink">Request sent</p>
            <p className="mx-auto mt-3 max-w-md text-ink/75">
              Taking you to your confirmation…{" "}
              <a href="/thank-you" className="font-medium text-crate underline">Tap here if nothing happens.</a>
            </p>
          </div>
        ) : (
        <form onSubmit={handleSubmit} noValidate aria-busy={submitting} className="mt-8 space-y-5">
          {/* Honeypot — hidden from real users via CSS, invisible to screen readers */}
          <div aria-hidden="true" className="hidden">
            <label htmlFor="company">Company</label>
            <input
              id="company"
              tabIndex={-1}
              autoComplete="off"
              value={form.honeypot}
              onChange={(e) => setForm({ ...form, honeypot: e.target.value })}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <div className={`fl${form.name ? " filled" : ""}`}>
                <input id="name" {...fp("name")} enterKeyHint="next" autoComplete="name" className={cls("name")} value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <label htmlFor="name">Full name</label>
              </div>
              <FieldError id="name" msg={errors.name} />
            </div>
            <div>
              <div className={`fl${form.email ? " filled" : ""}`}>
                <input id="email" {...fp("email")} enterKeyHint="next" type="email" autoComplete="email" className={cls("email")} value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
                <label htmlFor="email">Email</label>
              </div>
              <FieldError id="email" msg={errors.email} />
            </div>
          </div>

          <div>
            <div className={`fl${form.phone ? " filled" : ""}`}>
              <input id="phone" {...fp("phone")} enterKeyHint="next" type="tel" autoComplete="tel" className={cls("phone")} value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <label htmlFor="phone">Phone</label>
            </div>
            <FieldError id="phone" msg={errors.phone} />
          </div>

          <div>
            <div className={`fl${form.street ? " filled" : ""}`}>
            <AddressAutocomplete
              id="street"
              className={cls("street")}
              inputProps={{ ...fp("street"), enterKeyHint: "next" }}
              value={form.street}
              onChange={(street) => setForm({ ...form, street })}
              onAddressSelected={(addr: ParsedAddress) => {
                autoFilled.current = { ...autoFilled.current, city: addr.city || autoFilled.current.city, state: addr.state || autoFilled.current.state };
                setForm((f) => ({
                  ...f,
                  street: addr.street || f.street,
                  city: addr.city || f.city,
                  state: addr.state || f.state,
                  zip: addr.zip || f.zip,
                }));
              }}
            />
              <label htmlFor="street">Street address</label>
            </div>
            <FieldError id="street" msg={errors.street} />
          </div>

          {/* Zip comes first: once it verifies, city and state fill themselves in. */}
          <div className="grid gap-5 sm:grid-cols-[7rem_1fr_5rem]">
            <div>
              <div className={`fl${form.zip ? " filled" : ""}`}>
                <input id="zip" {...fp("zip")} enterKeyHint="next" inputMode="numeric" maxLength={10} autoComplete="postal-code"
                className={cls("zip")} value={form.zip}
                onChange={(e) => setForm({ ...form, zip: e.target.value.replace(/\D/g, "").slice(0, 5) })} />
                <label htmlFor="zip">Zip code</label>
              </div>
              <FieldError id="zip" msg={errors.zip} />
            </div>
            <div className="grid grid-cols-[1fr_5rem] gap-5 sm:contents">
              <div>
                <div className={`fl${form.city ? " filled" : ""}`}>
                  <input id="city" {...fp("city")} enterKeyHint="next" autoComplete="address-level2" className={cls("city")} value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })} />
                  <label htmlFor="city">City</label>
                </div>
                <FieldError id="city" msg={errors.city} />
              </div>
              <div>
                <div className={`fl${form.state ? " filled" : ""}`}>
                  <input id="state" {...fp("state")} enterKeyHint="next" maxLength={2} autoComplete="address-level1"
                  className={cls("state", " uppercase")} value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })} />
                  <label htmlFor="state">State</label>
                </div>
                <FieldError id="state" msg={errors.state} />
              </div>
            </div>
          </div>

          <div className="text-sm">
            {zipStatus === "checking" && <p className="text-ink/70">Checking zip code…</p>}
            {zipStatus === "verified" && zipInfo && (
              <p className="text-crate">
                ✓ Verified: {zipInfo.city}, {zipInfo.stateAbbreviation}
                {distanceMiles !== null && (
                  <>
                    {" "}·{" "}
                    {distanceMiles <= distanceRadius ? (
                      <span className="text-ink/70">within our free {distanceRadius}-mile delivery zone</span>
                    ) : (
                      <span className="text-ink/70">
                        ~{Math.round(distanceMiles)} mi from our nearest hub. An estimated ${estimatedFee.toFixed(2)} delivery fee applies
                      </span>
                    )}
                  </>
                )}
              </p>
            )}
          </div>

          <div>
            <label className={labelClass} htmlFor="deliveryDate">Delivery and pickup dates</label>
            <DateRangePicker
              id="deliveryDate"
              delivery={form.deliveryDate}
              pickup={form.pickupDate}
              onChange={(deliveryDate, pickupDate) => setForm((f) => ({ ...f, deliveryDate, pickupDate }))}
              onClose={() => setTouched((t) => ({ ...t, deliveryDate: true, pickupDate: true }))}
              invalid={Boolean(errors.deliveryDate || errors.pickupDate)}
              describedBy={
                [errors.deliveryDate && "deliveryDate-error", errors.pickupDate && "pickupDate-error"]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
            />
            <FieldError id="deliveryDate" msg={errors.deliveryDate} />
            <FieldError id="pickupDate" msg={errors.pickupDate} />
          </div>

          <div className="rounded-md border border-line bg-white/70 p-4">
            <p className="font-medium text-ink">Where should we pick the empties up?</p>
<p className="mt-0.5 text-sm text-ink/70">Usually the new place.</p>
            <button
              type="button"
              onClick={() => {
                // Copied values count as "filled by us", so changing the pickup zip later refreshes them.
                autoFilled.current = { ...autoFilled.current, pickupCity: form.city, pickupState: form.state };
                setForm((f) => ({
                  ...f,
                  pickupStreet: f.street,
                  pickupCity: f.city,
                  pickupState: f.state,
                  pickupZip: f.zip,
                }));
              }}
              className="mt-3 min-h-11 rounded-md border border-crate px-3 py-1.5 text-sm font-medium text-crate hover:bg-crate/5"
            >
              Same as delivery address
            </button>

            <div className="mt-4 space-y-4 border-t border-line pt-4">
              <div>
                <div className={`fl${form.pickupStreet ? " filled" : ""}`}>
                  <input id="pickupStreet" {...fp("pickupStreet")} enterKeyHint="next" autoComplete="off" className={cls("pickupStreet")} value={form.pickupStreet}
                  onChange={(e) => setForm({ ...form, pickupStreet: e.target.value })} />
                  <label htmlFor="pickupStreet">Pickup street address</label>
                </div>
                <FieldError id="pickupStreet" msg={errors.pickupStreet} />
              </div>
              <div className="grid gap-4 sm:grid-cols-[7rem_1fr_5rem]">
                <div>
                  <div className={`fl${form.pickupZip ? " filled" : ""}`}>
                    <input id="pickupZip" {...fp("pickupZip")} enterKeyHint="next" inputMode="numeric" maxLength={10} className={cls("pickupZip")} value={form.pickupZip}
                    onChange={(e) => setForm({ ...form, pickupZip: e.target.value.replace(/\D/g, "").slice(0, 5) })} />
                    <label htmlFor="pickupZip">Zip code</label>
                  </div>
                  <FieldError id="pickupZip" msg={errors.pickupZip} />
                </div>
                <div className="grid grid-cols-[1fr_5rem] gap-4 sm:contents">
                  <div>
                    <div className={`fl${form.pickupCity ? " filled" : ""}`}>
                      <input id="pickupCity" {...fp("pickupCity")} enterKeyHint="next" className={cls("pickupCity")} value={form.pickupCity}
                      onChange={(e) => setForm({ ...form, pickupCity: e.target.value })} />
                      <label htmlFor="pickupCity">City</label>
                    </div>
                    <FieldError id="pickupCity" msg={errors.pickupCity} />
                  </div>
                  <div>
                    <div className={`fl${form.pickupState ? " filled" : ""}`}>
                      <input id="pickupState" {...fp("pickupState")} enterKeyHint="next" maxLength={2} className={cls("pickupState", " uppercase")} value={form.pickupState}
                      onChange={(e) => setForm({ ...form, pickupState: e.target.value.toUpperCase() })} />
                      <label htmlFor="pickupState">State</label>
                    </div>
                    <FieldError id="pickupState" msg={errors.pickupState} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {rentalDays !== null && rentalDays > 0 && (
            <div className="rounded-md border border-line bg-white/70 p-3 text-sm">
              {isBuild ? (
                <p className="text-ink/80">
                  <span className="font-semibold text-ink">{rentalDays}-day rental</span>, billed as{" "}
                  {billedWeeks} week{billedWeeks > 1 ? "s" : ""}.
                </p>
              ) : extraDays === 0 ? (
<p className="text-ink/80"><span className="font-semibold text-crate">{rentalDays}-day rental</span> is included.</p>
              ) : (
<p className="text-ink/80">
                  <span className="font-semibold text-ink">{rentalDays}-day rental</span>: {includedDays} included,
                  plus {extraDays} day{extraDays > 1 ? "s" : ""} at ${(selectedPackage?.dailyRate ?? 0).toFixed(0)}/day.
                </p>
              )}
            </div>
          )}

          <fieldset id="packageId">
            <legend className={labelClass}>Package</legend>
            <div className="mt-2 grid gap-3 pl-2">
              {[
                ...packages.map((p) => ({ group: "Pick a size", id: p.id, name: p.name, detail: `${p.totes} totes, ${p.days} days`, price: `$${p.price}` })),
                { group: "Something else", id: eventPackage.id, name: `${eventPackage.name} (weddings & events)`, detail: `${eventPackage.totes} totes, ${eventPackage.days} days`, price: `$${eventPackage.price}` },
                { group: "Something else", id: "build", name: "Build your own package", detail: "Choose your tote count", price: "" },
                { group: "Something else", id: "custom", name: "Not sure / need a custom quote", detail: "Tell us what you need in the notes", price: "" },
              ].map((o, i, all) => (
                <Fragment key={o.id}>
                {(i === 0 || all[i - 1].group !== o.group) && (
                  <p className={`text-xs font-semibold uppercase tracking-wide text-crate${i === 0 ? "" : " mt-2"}`}>{o.group}</p>
                )}
                <label
                  className="pick-card card-edge relative flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md border border-line bg-white px-3 py-2"
                >
                  <input
                    type="radio"
                    name="packageId"
                    value={o.id}
                    checked={form.packageId === o.id}
                    onChange={() => setForm({ ...form, packageId: o.id })}
                    className="sr-only"
                  />
                  {/* Border notch: a patch in the section background hides the square corner and a green
                      path redraws the border following the tote: flat under its base, then angled up its tapered side. Border-box px (2px border). */}
                  <svg aria-hidden="true" className="pick-notch" viewBox="0 0 33 33" width="33" height="33">
                    <rect width="33" height="33" fill="var(--tint-green)" />
                    <path d="M2 33V19.2Q2 18.2 3 18.2H18.2Q20.6 18.2 21 15.8L24.3 3.2Q24.6 2 26 2H33V33Z" fill="#fff" />
                    <path d="M1 33V19.2Q1 17.2 3 17.2H18.2Q19.8 17.2 20.1 15.6L23.4 3Q23.9 1 26 1H33" fill="none" stroke="var(--crate-green)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  </svg>
                  <span aria-hidden="true" className="pick-badge">
                    <span className="pick-lines"><i /><i /><i /></span>
                    <svg viewBox="0 0 70 70" className="pick-tote h-[1.875rem] w-[1.875rem]">
                      <path d="M9,28L61,28Q64,28 63.25,30.9L58.25,50.1Q57.5,53 54.5,53L15.5,53Q12.5,53 11.75,50.1L6.75,30.9Q6,28 9,28Z" fill="#14211C" />
                      <path d="M17,33L53,33L51,46L19,46Z" fill="#1B2620" />
                      <rect x="3" y="18" width="64" height="10" rx="3" fill="#F5A524" />
                    </svg>
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink">{o.name}</span>
                    <span className="block text-xs text-ink/70">{o.detail}</span>
                  </span>
                  {o.price && <span className="text-base font-bold text-ink">{o.price}</span>}
                </label>
                </Fragment>
              ))}
            </div>
          </fieldset>

          {isBuild && (
            <div className="grid gap-5 rounded-md border border-line bg-white/70 p-4 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="customTotes">
                  Number of totes ({customPackage.minTotes}–{customPackage.maxTotes})
                </label>
                <input
                  id="customTotes"
                  type="number"
                  inputMode="numeric"
                  min={customPackage.minTotes}
                  max={customPackage.maxTotes}
                  {...fp("customTotes")}
                  className={cls("customTotes")}
                  value={customTotes}
                  onChange={(e) => setCustomTotes(Math.round(Number(e.target.value)) || 0)}
                  onBlur={() => setCustomTotes(clampTotes(customTotes))}
                />
                <FieldError id="customTotes" msg={errors.customTotes} />
              </div>
              <div>
                <label className={labelClass} htmlFor="customWeeks">Rental length</label>
                <select
                  id="customWeeks"
                  className={inputClass}
                  value={Math.min(billedWeeks, customPackage.maxWeeks)}
                  onChange={(e) => {
                    const w = Number(e.target.value);
                    setCustomWeeks(w);
                    if (form.deliveryDate) setForm({ ...form, pickupDate: addDays(form.deliveryDate, 7 * w) });
                  }}
                >
                  {Array.from({ length: customPackage.maxWeeks }, (_, i) => i + 1).map((w) => (
                    <option key={w} value={w}>{w} week{w > 1 ? "s" : ""}</option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-ink/70 sm:col-span-2">
                Changing the rental length moves your pickup date. You can also pick the dates
                yourself; we bill in whole weeks.
                {buildQuote && ` Includes ${buildQuote.dollies} 4-wheel ${buildQuote.dollies > 1 ? "dollies" : "dolly"}.`}
              </p>
            </div>
          )}

          <div>
            <label className={labelClass} htmlFor="notes">
              Anything we should know?{" "}
              <span className="font-normal text-ink/70">(optional)</span>
            </label>
            <textarea
              id="notes"
              rows={3}
              className={inputClass}
              placeholder="e.g. need more totes than the packages above, tight stairwell, specific drop-off time..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <fieldset>
            <legend className={labelClass}>Add-ons (optional)</legend>
            <div className="mt-2 space-y-2">
              {addOns.filter((a) => !(isBuild && a.id === "extra-tote")).map((a) => {
                const qty = addOnQty[a.id] ?? 0;
                const setQty = (n: number) =>
                  setAddOnQty({ ...addOnQty, [a.id]: Math.min(20, Math.max(0, n)) });
                return (
                  <div key={a.id} className="flex items-center justify-between rounded-md border border-line px-3 py-2">
                    <div className="text-sm">
                      <span className="text-ink/80">{a.name}</span>
                      <span className="ml-2 text-ink/70">
                        ${a.price} {a.unit !== "flat" ? a.unit : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setQty(qty - 1)}
                        disabled={qty === 0}
                        aria-label={`Remove one ${a.name}`}
                        className="h-11 w-11 rounded-md border border-line text-lg leading-none text-ink disabled:opacity-30"
                      >
                        −
                      </button>
                      <span className="text-sm font-semibold tabular-nums">
                        <RollNumber value={qty} />
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty(qty + 1)}
                        aria-label={`Add one ${a.name}`}
                        className="h-11 w-11 rounded-md border border-line text-lg leading-none text-ink"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </fieldset>

          <div>
            {!promo && !promoOpen && !promoError ? (
              <button
                type="button"
                onClick={() => setPromoOpen(true)}
                className="min-h-11 text-sm font-medium text-crate underline"
              >
                Have a promo or realtor code?
              </button>
            ) : (
              <>
            <label className={labelClass} htmlFor="promoCode">Promo code (optional)</label>
            {promo ? (
              <div className="mt-1 flex items-center justify-between rounded-md border border-crate bg-white px-3 py-2 text-sm">
                <span className="text-ink">
                  <span className="font-semibold">{promo.code}</span>
                  <span className="text-ink/70"> applied: {promo.label}</span>
                </span>
                <button type="button" onClick={removePromo} className="min-h-11 px-2 font-medium text-crate hover:underline">
                  Remove
                </button>
              </div>
            ) : (
              <div className="mt-1 flex gap-2">
                <input
                  id="promoCode"
                  autoFocus
                  aria-invalid={promoError ? true : undefined}
                  aria-describedby={promoError ? "promoCode-error" : undefined}
                  className={`${inputClass} mt-0 uppercase${promoError ? " border-red-600! bg-red-50/40" : ""}`}
                  value={promoInput}
                  autoComplete="off"
                  onChange={(e) => {
                    setPromoInput(e.target.value);
                    setPromoError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      applyPromo();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={applyPromo}
                  disabled={promoChecking}
                  aria-busy={promoChecking}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md border border-crate px-4 text-sm font-semibold text-crate hover:bg-crate/5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {promoChecking && <Spinner className="h-3.5 w-3.5" />}
                  {promoChecking ? "Checking…" : "Apply"}
                </button>
              </div>
            )}
              </>
            )}
            <FieldError id="promoCode" msg={promoError ?? undefined} />
            {promo && form.packageId === "custom" && (
              <p className="mt-1 text-xs text-ink/70">We&rsquo;ll apply this code to your custom quote when we reply.</p>
            )}
          </div>

          {serverError && <p role="alert" className="text-sm text-red-700">{serverError}</p>}

          <div>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                id="agreed"
                {...fp("agreed")}
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="ck-box mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-[1.5px] border-ink/50 bg-white transition-colors peer-checked:border-crate peer-checked:bg-crate peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-crate peer-aria-invalid:border-red-600"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M2 7.5l3.2 3L12 3.5" stroke="#F7F4ED" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="text-sm text-ink/80">
                I have reviewed and agree to the{" "}
                <a href="/rental-agreement" target="_blank" rel="noopener noreferrer" className="font-medium text-crate underline">
                  rental agreement
                </a>
                ,{" "}
                <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-medium text-crate underline">
                  terms
                </a>
                , and{" "}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium text-crate underline">
                  privacy policy
                </a>
                .
              </span>
            </label>
            <FieldError id="agreed" msg={errors.agreed} />
          </div>

          <div className="rounded-md border border-crate bg-crate/5 p-4 tabular-nums">
            {form.packageId === "custom" ? (
              <p className="text-sm text-ink/80">
                <span className="font-semibold text-ink">No estimate to show yet.</span> Tell us
                what you need in the notes above and we&rsquo;ll send a real quote when we reply.
              </p>
            ) : (
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-ink">Estimated total</span>
                <span className="text-right">
                  {promoSavings > 0 && (
                    <span className="mr-2 text-sm text-ink/70 line-through">${subtotalBeforePromo.toFixed(2)}</span>
                  )}
                  <CountUp value={estimatedTotal} className="rounded px-1 text-2xl font-extrabold tabular-nums text-ink" />
                </span>
              </div>
            )}
            <div className="mt-2 space-y-1 text-sm text-ink/70">
              {buildQuote ? (
                <div className="flex justify-between">
                  <span>
                    Custom: {buildQuote.totes} totes, {buildQuote.weeks} week{buildQuote.weeks > 1 ? "s" : ""}
                  </span>
                  <span>${buildQuote.price.toFixed(2)}</span>
                </div>
              ) : (
                selectedPackage && (
                  <div className="flex justify-between">
                    <span>{selectedPackage.name} ({selectedPackage.totes} totes)</span>
                    <span>${selectedPackage.price.toFixed(2)}</span>
                  </div>
                )
              )}
              {extraDays > 0 && (
                <div className="flex justify-between">
                  <span>
                    +{extraDays} day{extraDays > 1 ? "s" : ""} @ ${(selectedPackage?.dailyRate ?? 0).toFixed(0)}/day
                  </span>
                  <span>${extraDaysTotal.toFixed(2)}</span>
                </div>
              )}
              {addOns.map((a) => {
                const qty = addOnQty[a.id] ?? 0;
                if (qty <= 0) return null;
                return (
                  <div key={a.id} className="flex justify-between">
                    <span>
                      {a.name}
                      {qty > 1 ? ` × ${qty}` : ""}
                    </span>
                    <span>${(a.price * qty).toFixed(2)}</span>
                  </div>
                );
              })}
              {promoSavings > 0 && (
                <div className="flex justify-between gap-3 font-medium text-crate">
                  <span>Promo {promo?.code}</span>
                  <span className="whitespace-nowrap">−${promoSavings.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Delivery trip</span>
                <span>
                  {zipStatus !== "verified" ? "Enter zip" : deliveryLegFee > 0 ? `$${deliveryLegFee.toFixed(2)}` : "Free"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Pickup trip</span>
                <span>
                  {pickupDistanceMiles === null ? "Enter zip" : pickupLegFee > 0 ? `$${pickupLegFee.toFixed(2)}` : "Free"}
                </span>
              </div>
              <p className="mt-3 border-t border-crate/20 pt-3 text-xs text-ink/70">
                Estimate only. We&rsquo;ll confirm the final amount when we reply.
              </p>
            </div>
          </div>

          {attempted && errorCount > 0 && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {errorCount === 1 ? "1 field needs a fix" : `${errorCount} fields need a fix`}. They&rsquo;re marked in red above. Everything else you entered is saved.
            </p>
          )}

          {showProgress && (
            <div>
              <p className="text-sm text-ink/80">
                {sectionsDone === sections.length
                  ? "All set. Send your request."
                  : `${sectionsDone} of ${sections.length} sections done`}
              </p>
              <div aria-hidden="true" className="mt-1.5 flex gap-1">
                {sections.map((keys, i) => (
                  <span
                    key={i}
                    className={`h-1.5 flex-1 rounded-sm transition-colors duration-200 ${
                      keys.every((k) => !rawErrors[k]) ? "bg-crate" : "bg-line"
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting && !sent}
            aria-busy={submitting}
            className="pack-btn relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-md bg-crate px-6 py-3 font-semibold text-paper hover:bg-crate-dark btn-edge disabled:cursor-not-allowed disabled:opacity-90"
          >
            {sent && (
              <span aria-hidden="true" className="pack-wipe">
              <svg aria-hidden="true" viewBox="0 0 100 56" className="pack-roll">
                <g transform="translate(25.5 3) scale(0.7)">
                  <path d="M9,28L61,28Q64,28 63.25,30.9L58.25,50.1Q57.5,53 54.5,53L15.5,53Q12.5,53 11.75,50.1L6.75,30.9Q6,28 9,28Z" fill="#14211C" />
                  <path d="M17,33L53,33L51,46L19,46Z" fill="#1B2620" />
                  <rect x="3" y="18" width="64" height="10" rx="3" fill="#F5A524" />
                </g>
                <rect x="22" y="40" width="56" height="5" rx="2" fill="#14211C" />
                <circle cx="31" cy="50" r="5" fill="#14211C" />
                <circle cx="31" cy="48.5" r="1.2" fill="#F7F4ED" />
                <circle cx="69" cy="50" r="5" fill="#14211C" />
                <circle cx="69" cy="48.5" r="1.2" fill="#F7F4ED" />
              </svg>
              </span>
            )}
            <span role="status">{submitting ? "Packing up…" : "Request these dates"}</span>
          </button>
          <p className="text-xs text-ink/70">
Submitting a request doesn&rsquo;t charge you or lock in your dates. We&rsquo;ll confirm availability first.
          </p>
        </form>
        )}
      </div>
    </section>
  );
}
