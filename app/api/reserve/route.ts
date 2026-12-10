import { NextRequest, NextResponse } from "next/server";
import { bookablePackages, addOns, siteConfig, customPackage } from "@/lib/site-config";
import { customQuote } from "@/lib/pricing";
import { lookupZip, nearestHub, calculateDeliveryFee } from "@/lib/geo";
import { sendOwnerNotification, sendCustomerConfirmation, type BookingDetails } from "@/lib/email";
import { findPromo, promoDiscount } from "@/lib/promo";
import { promoCodes } from "@/lib/promo-codes";

// Recently handled booking IDs. In-memory, so per server instance; Resend's
// idempotency key (lib/email.ts) is the backstop across instances.
const seenRequests = new Map<string, number>();

// Reservation REQUEST endpoint — no payment is taken here.
//
// The customer submits their details, we email them a confirmation that we've
// received it, and we email the owner the full request. Payment is arranged
// separately once the owner confirms availability.
//
// The price shown is an ESTIMATE. Nothing is charged, so the figures here are
// for the owner's quoting convenience, not a binding total.

const recentRequests = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 5;

function isRateLimited(ip: string) {
  const now = Date.now();
  const recent = (recentRequests.get(ip) || []).filter((t) => t > now - RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) return true;
  recent.push(now);
  recentRequests.set(ip, recent);
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "unknown";
    if (isRateLimited(ip)) {
      return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
    }

    const body = await req.json();
    const {
      packageId, addOnQuantities, name, email, phone,
      address, pickupAddress, agreed, zip, pickupZip,
      deliveryDate, pickupDate, honeypot, notes, promoCode, customTotes, requestId,
    } = body;

    if (honeypot) {
      return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
    }
    if (agreed !== true) {
      return NextResponse.json({ error: "Check the box to accept the rental agreement, terms, and privacy policy.", field: "agreed" }, { status: 400 });
    }

    // "custom" isn't a real package — it means the customer didn't see a fit
    // and wants a quote built around their notes instead. There's no fixed
    // price to fall back on, so the estimate math below just treats it as $0
    // and the owner works out real numbers from the notes field.
    const isCustomRequest = packageId === "custom";
    const isBuild = packageId === "build";
    let buildTotes = 0;
    if (isBuild) {
      buildTotes = Number(customTotes);
      if (
        !Number.isInteger(buildTotes) ||
        buildTotes < customPackage.minTotes ||
        buildTotes > customPackage.maxTotes
      ) {
        return NextResponse.json(
          { error: `Enter a tote count between ${customPackage.minTotes} and ${customPackage.maxTotes}.`, field: "customTotes" },
          { status: 400 }
        );
      }
    }
    // A build is priced below, once the rental length is known; this
    // placeholder just lets the shared checks that follow run.
    let pkg = isCustomRequest
      ? { name: "Custom (see notes)", totes: 0, days: 14, price: 0, dailyRate: 0 }
      : isBuild
        ? { name: "Build your own", totes: buildTotes, days: 14, price: 0, dailyRate: 0 }
        : bookablePackages.find((p) => p.id === packageId);
    if (!pkg) {
      return NextResponse.json({ error: "Invalid package selected." }, { status: 400 });
    }
    if (!name || !email || !phone || !address || !zip || !deliveryDate || !pickupDate) {
      return NextResponse.json({ error: "Missing required booking details." }, { status: 400 });
    }
    // Length caps: a normal entry is far shorter; this keeps pasted junk out of the emails.
    const tooLong = (v: unknown, max: number) => typeof v !== "string" || v.length > max;
    if (tooLong(name, 120) || tooLong(email, 200) || tooLong(phone, 40)) {
      return NextResponse.json({ error: "One of your contact details is too long. Shorten it and try again." }, { status: 400 });
    }
    if ((typeof address === "string" ? address : JSON.stringify(address ?? "")).length > 300 ||
        JSON.stringify(pickupAddress ?? "").length > 300) {
      return NextResponse.json({ error: "That address is too long. Shorten it and try again.", field: "street" }, { status: 400 });
    }
    // Dates must be real YYYY-MM-DD days, pickup on or after delivery (same rule as the form).
    const isDay = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v).getTime());
    if (!isDay(deliveryDate) || !isDay(pickupDate) || new Date(pickupDate).getTime() < new Date(deliveryDate).getTime()) {
      return NextResponse.json({ error: "Pick a delivery day, then a pickup day on or after it.", field: "deliveryDate" }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "That email looks incomplete. Use the format name@example.com.", field: "email" }, { status: 400 });
    }
    if (!/^\d{5}$/.test(zip)) {
      return NextResponse.json({ error: "Enter a 5-digit zip code, like 49544.", field: "zip" }, { status: 400 });
    }

    // Recompute the estimate server-side so the owner's email shows real
    // numbers rather than whatever the browser calculated.
    let deliveryFee = 0;
    let distanceMiles: number | null = null;

    const customerZip = await lookupZip(zip);
    if (customerZip) {
      const { hub, miles } = nearestHub(customerZip.latitude, customerZip.longitude);
      distanceMiles = miles;
      deliveryFee = calculateDeliveryFee(
        miles, hub.freeRadiusMiles, siteConfig.perMileFeeBeyondRadius
      );
    }

    let pickupFee = 0;
    if (/^\d{5}$/.test(String(pickupZip ?? ""))) {
      const pz = await lookupZip(String(pickupZip));
      if (pz) {
        const { hub, miles } = nearestHub(pz.latitude, pz.longitude);
        pickupFee = calculateDeliveryFee(
          miles, hub.freeRadiusMiles, siteConfig.perMileFeeBeyondRadius
        );
      }
    }

    const rentalDays = Math.max(
      0,
      Math.round((new Date(pickupDate).getTime() - new Date(deliveryDate).getTime()) / 86_400_000)
    );
    if (isBuild) {
      // Whole weeks, same rule as the form: ceil(days / 7), at least 1.
      const q = customQuote(buildTotes, Math.max(1, Math.ceil(rentalDays / 7)));
      pkg = {
        name: `Build your own, ${q.weeks} week${q.weeks > 1 ? "s" : ""}, ${q.dollies} ${q.dollies > 1 ? "dollies" : "dolly"}`,
        totes: q.totes,
        days: rentalDays, // weeks are already in the price, so no extra days
        price: q.price,
        dailyRate: 0,
      };
    }
    const extraDays = Math.min(60, Math.max(0, rentalDays > pkg.days ? rentalDays - pkg.days : 0));

    let addOnTotal = 0;
    const addOnLines: string[] = [];
    if (addOnQuantities && typeof addOnQuantities === "object") {
      for (const [id, qtyRaw] of Object.entries(addOnQuantities)) {
        const qty = Math.min(20, Math.max(0, Number(qtyRaw) || 0));
        const a = addOns.find((x) => x.id === id);
        if (!a || qty <= 0) continue;
        addOnTotal += a.price * qty;
        addOnLines.push(`${qty}× ${a.name}`);
      }
    }

    // Promo: re-checked here so the browser can't send its own discount.
    // A code that's invalid or expired by submit time is dropped, not an error.
    let promoLine = "";
    let promoSavings = 0;
    if (promoCode) {
      const result = findPromo(promoCodes, promoCode);
      if (result.ok) {
        promoSavings = promoDiscount(result.promo, pkg.price);
        promoLine = isCustomRequest
          ? `${result.promo.code}: ${result.promo.label} (apply to custom quote)`
          : `${result.promo.code}: ${result.promo.label} (−$${promoSavings.toFixed(2)})`;
      }
    }

    const estimate =
      pkg.price + extraDays * pkg.dailyRate + addOnTotal + deliveryFee + pickupFee - promoSavings;

    const details: BookingDetails = {
      name, email, phone,
      address,
      pickupAddress: pickupAddress || address,
      deliveryDate, pickupDate,
      packageName: pkg.name,
      totes: pkg.totes,
      addOnSummary: addOnLines.join(", "),
      deliveryFee: (deliveryFee + pickupFee).toFixed(2),
      distanceMiles: distanceMiles !== null ? distanceMiles.toFixed(1) : "",
      amountTotal: estimate.toFixed(2),
      promoSummary: promoLine,
      // Client-made ID for this booking attempt (see BookingForm). Reused on retries.
      sessionId:
        typeof requestId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(requestId)
          ? `req-${requestId}`
          : `req-${Date.now()}`,
      rentalDays,
      extraDays,
      notes: typeof notes === "string" ? notes.slice(0, 2000).trim() : "",
    };

    // Both emails are best-effort and swallow their own errors — a mail
    // failure must never make a submitted request look like it failed.
    // Requires a Resend-verified domain with FROM_EMAIL set to an address on
    // it; the shared resend.dev sender can only reach the account owner.
    // Same request ID seen in the last 24h on this server: skip the emails, report success.
    if (seenRequests.has(details.sessionId)) return NextResponse.json({ ok: true });
    seenRequests.set(details.sessionId, Date.now());
    for (const [k, t] of seenRequests) if (Date.now() - t > 86_400_000) seenRequests.delete(k);

    await Promise.all([
      sendOwnerNotification(details),
      sendCustomerConfirmation(details),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Reservation request error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
