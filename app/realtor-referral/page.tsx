import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { siteConfig, packages } from "@/lib/site-config";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/realtor-referral",
  title: "Realtor Referral Program for Tote Rentals",
  description: `Give your clients ${siteConfig.realtorReferral.clientDiscountPercent}% off their ${siteConfig.name} tote rental. Free for Grand Rapids and Lakeshore agents to join.`,
});

const { clientDiscountPercent } = siteConfig.realtorReferral;

// Base package price after the referral discount, e.g. 69 -> "62.10".
const discounted = (price: number) => (price * (1 - clientDiscountPercent / 100)).toFixed(2);

// Both "get your code" buttons open the agent's email client with the subject
// and a ready-to-send message already filled in, so signing up is one click and
// a send. The short fill-in block collects what's needed to issue a code and
// pay them; their email address comes through automatically either way.
const referralSubject = `${siteConfig.name}GR - Realtor Referral Program`;

const referralBody = [
  `Hi ${siteConfig.name},`,
  "",
  "I'd like to join the realtor referral program and get my referral code.",
  "",
  "  Name:",
  "  Brokerage:",
  "  Best phone:",
  "",
  "I'll pass the code along to clients who are moving.",
  "",
  "Thanks!",
].join("\n");

// encodeURIComponent keeps spaces, newlines and punctuation intact across
// email clients — an unencoded subject can get truncated at the first space.
const referralMailto =
  `mailto:${siteConfig.email}` +
  `?subject=${encodeURIComponent(referralSubject)}` +
  `&body=${encodeURIComponent(referralBody)}`;

const steps = [
  {
    n: "1",
    title: "Get your code",
    body: "Email or call us and we'll set you up with a referral code in your name. Takes about five minutes and costs nothing.",
  },
  {
    n: "2",
    title: "Pass it along",
    body: `Give it to clients when a closing date firms up. They put your name or code on the booking request, and we take ${clientDiscountPercent}% off their package price.`,
  },
  {
    n: "3",
    title: "We deliver",
    body: "We handle the totes, the delivery, and the pickup. Nothing lands back on your plate, and you hear from us if anything comes up.",
  },
  {
    n: "4",
    title: "They save",
    body: `Your client pays ${100 - clientDiscountPercent}% of the base package price. There's nothing for you to track.`,
  },
];

const why = [
  {
    title: "Something clients actually use",
    body: "Most closing gifts get used once and forgotten. Totes are something your client needs the week they're packing.",
  },
  {
    title: "Less clutter while listed",
    body: "Matching totes stack neatly, so there's less clutter in the house while it's on the market.",
  },
  {
    title: "Easier packing",
    body: "No hunting for boxes, no taping, no breaking cardboard down afterward.",
  },
  {
    title: "Zero effort on your end",
    body: "No inventory, no scheduling, no follow-up. You hand over a code and we take it from there.",
  },
];

const faqs = [
  {
    q: "Is there any cost to join?",
    a: "No. There's no fee, no minimum and no commitment. Refer one client or fifty.",
  },
  {
    q: "What does my client get?",
    a: `${clientDiscountPercent}% off the base package price when they put your name or code on the booking request. Add-ons, extra days, and delivery fees beyond the free zone are charged at standard rates.`,
  },
  {
    q: "Do you pay agents for referrals?",
    a: "No. The program gives your client a discount; we don't pay the agent.",
  },
  {
    q: "How do I know a referral was mine?",
    a: "Your client puts your name or code in the notes box on the booking request. We log it and apply the discount when we confirm the reservation.",
  },
  {
    q: "What if my client books without mentioning me?",
    a: "Let us know before delivery and we'll apply the discount, as long as the client confirms you sent them.",
  },
  {
    q: "Can I refer buyers as well as sellers?",
    a: "Yes. Buyers are moving too, and they can need the totes longer because they unpack on the other end.",
  },
  {
    q: "Do you work with brokerages?",
    a: "Yes. If you want to set this up office-wide rather than agent by agent, call and we'll work something out.",
  },
];

export default function RealtorReferralPage() {
  return (
    <main id="main" tabIndex={-1} className="focus:outline-none">
      <Header />

      <section className="bg-tint-green">
        <div className="mx-auto max-w-4xl px-5 py-16 text-center">
          <h1 className="text-4xl font-extrabold leading-tight text-ink">
            Your clients are moving anyway.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-ink/75">
            Free for Grand Rapids &amp; Lakeshore agents. Give your clients {clientDiscountPercent}% off
            their move, with nothing to manage.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href={referralMailto}
              className="rounded-md bg-crate px-6 py-3 font-semibold text-paper hover:bg-crate-dark btn-edge"
            >
              Get your referral code
            </a>
            <a
              href={`tel:+1${siteConfig.phone.replace(/\D/g, "")}`}
              className="rounded-md border border-ink/20 px-6 py-3 font-semibold text-ink hover:bg-ink/5"
            >
              Call {siteConfig.phone}
            </a>
          </div>
        </div>
      </section>

      <section>
        <div className="mx-auto max-w-4xl px-5 py-16">
          <h2 className="section-h text-3xl font-bold text-ink">How it works</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <div key={s.n} className="relative flex gap-4 sm:block">
                {i < steps.length - 1 && (
                  <>
                    <span aria-hidden="true" className="absolute -bottom-6 left-[15px] top-8 w-0.5 bg-crate sm:hidden" />
                    <span aria-hidden="true" className="absolute left-8 top-[15px] hidden h-0.5 w-[calc(100%-0.5rem)] bg-crate lg:block" />
                  </>
                )}
                <div className="btn-edge relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-crate text-sm font-bold text-paper">{s.n}</div>
                <div>
                  <h3 className="font-bold text-ink sm:mt-3">{s.title}</h3>
                  <p className="mt-2 text-base text-ink/75">{s.body}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 rounded-lg border border-line bg-tint-sand p-6">
            <p className="text-sm text-ink/80">
              <span className="font-semibold text-ink">Example:</span> {clientDiscountPercent}%
              off is ${discounted(packages[0].price)} instead of ${packages[0].price} on a studio
              package.
            </p>
            <p className="mt-3 text-sm text-ink/70">
              <span className="font-semibold text-ink">Note:</span> the discount
              applies to the base package price only. We don&rsquo;t pay agents for referrals.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-tint-sand">
        <div className="mx-auto max-w-4xl px-5 py-16">
          <h2 className="section-h text-3xl font-bold text-ink">Why agents use us</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {why.map((w) => (
              <div key={w.title} className="rounded-lg border border-line bg-white/70 p-6">
                <h3 className="font-bold text-ink">{w.title}</h3>
                <p className="mt-2 text-base text-ink/75">{w.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="mx-auto max-w-4xl px-5 py-16">
          <h2 className="section-h text-3xl font-bold text-ink">What your clients pay</h2>
          <p className="mt-2 text-ink/75">
            Every package includes the totes, dolly, labels, and both trips. With your code,
            clients take {clientDiscountPercent}% off the base price.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {packages.map((pkg) => (
              <div key={pkg.id} className="rounded-lg border border-line bg-white/70 p-5">
                <p className="font-bold text-ink">{pkg.name}</p>
                <p className="mt-2 text-2xl font-extrabold text-ink">${discounted(pkg.price)}</p>
                <p className="text-sm text-ink/70 line-through">${pkg.price}</p>
                <p className="mt-1 text-sm text-ink/70">
                  {pkg.totes} totes, {pkg.days} days
                </p>
                <p className="mt-2 text-sm font-medium text-crate">
                  {clientDiscountPercent}% off with your code
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-tint-green">
        <div className="mx-auto max-w-3xl px-5 py-16">
          <h2 className="section-h text-3xl font-bold text-ink">Questions</h2>
          <div className="mt-6 space-y-3">
            {faqs.map((f) => (
              <details key={f.q} className="card-edge group rounded-lg border border-line bg-white px-4 py-2">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-medium text-ink">
                  {f.q}
                  <svg aria-hidden="true" viewBox="0 0 16 16" className="faq-icon ml-4 h-4 w-4 shrink-0 text-crate" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 8h10" /><path className="faq-v" d="M8 3v10" /></svg>
                </summary>
                <p className="mt-3 text-base text-ink/75">{f.a}</p>
              </details>
            ))}
          </div>

          <div className="mt-10 rounded-lg border border-line bg-white/70 p-6 text-center">
            <h3 className="text-xl font-bold text-ink">Ready to start referring?</h3>
            <p className="mt-2 text-base text-ink/75">
              One email and you&rsquo;ll have a code the same day.
            </p>
            <a
              href={referralMailto}
              className="mt-5 inline-block rounded-md bg-crate px-6 py-3 font-semibold text-paper hover:bg-crate-dark btn-edge"
            >
              Email {siteConfig.email}
            </a>
            <p className="mt-3 text-base text-ink/75">
              Or call{" "}
              <a href={`tel:+1${siteConfig.phone.replace(/\D/g, "")}`} className="font-medium text-crate hover:underline">
                {siteConfig.phone}
              </a>
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
