// Change these once you have your real brand name, city, and contact info.
// Every page pulls from here — nothing else in the codebase needs editing.
export const siteConfig = {
  name: "ToteRunner",
  // Legal entity name as filed with the State of Michigan. Use it where a contracting
  // party or copyright holder is named; use `name` for the brand everywhere else.
  legalName: "ToteRunner LLC",
  tagline: "We run the totes. You run the move.",
  // Signature block at the bottom of customer emails (lib/email.ts). Edit here to change it.
  // Gmail's own signature can't be added automatically — these emails are sent by Resend, not Gmail.
  emailSignature: {
    name: "Mitchell Landheer",
    title: "Owner",
  },
  // Plain description used where a tagline would be too clever (meta tags, SEO)
  descriptor: "Reusable moving totes, delivered and picked up.",
  domain: "https://www.toterunnergr.com",
  city: "Grand Rapids",
  region: "Grand Rapids & the Lakeshore",
  serviceAreas: [
    "Grand Rapids",
    "Wyoming",
    "Kentwood",
    "East Grand Rapids",
    "Grandville",
    "Walker",
    "Byron Center",
    "Jenison",
    "Hudsonville",
    "Rockford",
    "Cascade",
    "Ada",
    "Caledonia",
    "Comstock Park",
    "Coopersville",
    "Cutlerville",
    "Allendale",
    // Lakeshore hub
    "Muskegon",
    "North Muskegon",
    "Norton Shores",
    "Roosevelt Park",
    "Fruitport",
    "Spring Lake",
    "Ferrysburg",
    "Grand Haven",
    "Nunica",
  ],
  freeDeliveryRadiusMiles: 15, // adjust to your real service radius
  perMileFeeBeyondRadius: 1.5, // USD per mile beyond the free radius — set to 0 to disable
  businessZip: "49544", // primary hub — also used for structured data / schema.org
  email: "hello@toterunnergr.com",
  phone: "(616) 402-8504",
  gaMeasurementId: "G-0HVFL5SYZD",
  // Set these once you have real accounts — leave "#" to hide a broken link risk.
  // Leave a platform empty to hide its icon — a dead link is worse than none.
  social: {
    facebook: "https://www.facebook.com/ToteRunnerGR",
    instagram: "https://www.instagram.com/toterunnergr/",
    tiktok: "",
  },
  // Link customers use to leave a Google review (Google Business Profile).
  googleReviewUrl: "https://g.page/r/CaRhO6_85IgsEBI/review",
  // Real customer reviews shown on the homepage. Exact wording only, no edits.
  // Add one only after the customer has said we can use it. `url` is optional.
  reviews: [
    {
      name: "Nancy C.",
      town: "East Grand Rapids",
      package: "4+BR (60 totes)",
      rating: 5,
      text: "Great experience! Brand-new totes, delivered on time and picked up on time. I would do this again!",
      source: "Google review",
      url: "https://share.google/k8dTK15CVF4tHGtbA",
    },
    {
      name: "Lanae D.",
      town: "Hudsonville",
      package: "2BR (25 totes)",
      rating: 5,
      text: "We had a great experience using Tote Runner for our recent move! It made the whole process so much easier and less stressful. No fussing with finding, buying, or breaking down moving boxes. They dropped the totes right at our doorstep and picked them up when we were finished. Such a simple way to make moving less stressful. Highly recommend!",
      source: "Google review",
      url: "https://share.google/j5sXAzyZJvGlEjLXg",
    },
  ] as { name: string; town: string; package: string; rating: number; text: string; source: string; url?: string }[],
  // Referral terms. The agent is NOT paid. A client referred by a participating
  // agent gets this percent off the base package price (applied by hand when
  // the reservation is confirmed — there is no online payment).
  realtorReferral: {
    clientDiscountPercent: 10,
  },
  // Owner story shown in the About section — rewrite this in your own voice.
  // Local trust matters more than polish for this kind of business.
  about: {
    ownerNames: "Mitchell",
    homeTown: "Grand Rapids",
  },
  // Other uses beyond moving day — shown in the "also great for" section.
  otherUseCases: [
    "Temporary storage",
    "College move-in / move-out",
    "Office relocations",
    "Renovation & decluttering",
    "Business & bulk rentals",
    "Weddings & events", // links to /events (see components/WhyUs.tsx)
  ],
};

export type Hub = {
  id: string;
  name: string; // shown to customers in copy — keep it a place name
  zip: string;
  lat: number;
  lon: number;
  freeRadiusMiles: number;
};

// Delivery distance is measured to the NEAREST hub, so adding a hub widens
// the free zone rather than moving it. Coordinates are hardcoded on purpose:
// they never change, and it saves a Zippopotam call on every zip check.
//
// VERIFY these before launch — they are approximate zip centroids:
//   curl -s https://api.zippopotam.us/us/49544 | python3 -m json.tool
//   curl -s https://api.zippopotam.us/us/49441 | python3 -m json.tool
export const hubs: Hub[] = [
  {
    id: "grand-rapids",
    name: "Grand Rapids",
    zip: "49544",
    lat: 43.0281,
    lon: -85.7156,
    freeRadiusMiles: 15,
  },
  {
    id: "lakeshore",
    name: "Muskegon",
    zip: "49441",
    lat: 43.1911,
    lon: -86.2645,
    freeRadiusMiles: 15,
  },
];

export type Package = {
  id: string;
  name: string;
  totes: number;
  dollies: number; // 4-wheel dollies bundled with the package
  days: number;
  price: number; // USD — covers the full base rental period
  dailyRate: number; // USD per day beyond the base rental period
  blurb: string;
  includes: string[]; // bundled items shown on the pricing card
  popular?: boolean;
};

// Placeholder pricing — benchmarked against comparable tote-rental competitors,
// but still adjust to your actual delivery/tote costs before launch.
//
// Base period is 14 days because most moves run 2-4 weeks (pack + unpack).
// Past day 14, a per-day rate keeps short overruns cheap (nobody pays for a
// full week to keep totes two extra days).
//
// Daily rates are set to undercut Dragon Totes, the only reviewed competitor
// publishing a daily figure ($0.39/tote/day):
//   15 totes: $4/day  vs their $5.85
//   25 totes: $6/day  vs their $9.75
//   40 totes: $9/day  vs their $15.60
//   60 totes: $13/day vs their $23.40
// Verify against your real per-tote costs before launch — undercutting is only
// worth it if the margin survives it.
// Every package now bundles a dolly + labels; dollies come back to you, so the
// real recurring cost of the bundle is mostly the labels.
export const packages: Package[] = [
  {
    id: "studio",
    name: "Studio / 1 Bedroom",
    totes: 15,
    dollies: 1,
    days: 14,
    price: 69,
    dailyRate: 4,
    blurb: "Apartments and smaller spaces.",
    includes: ["1 dolly", "15 labels", "Delivery + pickup"],
  },
  {
    id: "two-bedroom",
    name: "2 Bedroom",
    totes: 25,
    dollies: 1,
    days: 14,
    price: 99,
    dailyRate: 6,
    blurb: "The most common home size.",
    includes: ["1 dolly", "25 labels", "Delivery + pickup"],
    popular: true,
  },
  {
    id: "three-bedroom",
    name: "3 Bedroom",
    totes: 40,
    dollies: 2,
    days: 14,
    price: 149,
    dailyRate: 9,
    blurb: "Most single-family homes.",
    includes: ["2 dollies", "40 labels", "Delivery + pickup"],
  },
  {
    id: "four-bedroom",
    name: "4+ Bedroom",
    totes: 60,
    dollies: 3,
    days: 14,
    price: 199,
    dailyRate: 13,
    blurb: "Large homes and full-estate moves.",
    includes: ["3 dollies", "60 labels", "Delivery + pickup"],
  },
];

// Event Package — for weddings, showers, grad parties. Kept OUT of `packages`
// on purpose: the moving pricing grid, the tote calculator, the custom-build
// price curve (lib/pricing.ts) and the realtor page all read `packages`, and
// this shouldn't show up in any of them. It's bookable through the form via
// `bookablePackages`, and has its own page at /events.
// dailyRate matches the Studio package (same 15 totes) for days past the 7.
export const eventPackage: Package = {
  id: "event",
  name: "Event Package",
  totes: 15,
  dollies: 1,
  days: 7,
  price: 59,
  dailyRate: 4,
  blurb: "Weddings, showers, grad parties — delivered to and picked up from your home.",
  includes: ["1 dolly", "15 labels", "Delivery + pickup"],
};

// Everything the booking form and /api/reserve accept by id.
export const bookablePackages: Package[] = [...packages, eventPackage];

// "Build your own package" rules. Prices are NOT set here: lib/pricing.ts blends
// between the four package prices above, so a custom build at 15/25/40/60 totes
// for 2 weeks costs exactly what the matching package does. Change a package
// price and the builder follows.
export const customPackage = {
  minTotes: 5, // owner can change; below the 15-tote Studio size
  maxTotes: 60, // full inventory — never raise this without buying totes
  minWeeks: 1,
  maxWeeks: 8, // builder limit; longer rentals are quoted by hand
  oneWeekFactor: 0.75, // a 1-week rental costs 75% of the 2-week price
};

export type AddOn = {
  id: string;
  name: string;
  price: number;
  unit: string; // e.g. "/day", "each", "/roll"
};

export const addOns: AddOn[] = [
  { id: "extra-tote", name: "Extra tote", price: 5, unit: "each" },
  { id: "hand-truck", name: "2-wheel hand truck", price: 18, unit: "flat" },
  { id: "extra-dolly", name: "Extra 4-wheel dolly", price: 12, unit: "each" },
];

// Published so customers see it before booking — reduces support emails.
// These are placeholders: decide your real numbers before launch.
// Damage / loss fees, shown on the rental agreement and terms pages.
// Set from the owner's decisions — confirm with your attorney that these are
// enforceable as liquidated damages under Michigan consumer law.
// Shown on the legal pages. Bump this whenever you change legal copy.
export const legalLastUpdated = "November 14, 2026";

export const damageFees = {
  perTote: 15,
  perAccessory: 25,
  cleaning: 15,
};

export const cancellationPolicy = {
  freeCancellationHours: 48,
  lateCancellationFee: 25, // USD, inside the free window
  postDeliveryRestockingFee: 49, // USD, if totes already delivered. Public wording: "fee to cover the delivery and return trip". Only one cancellation fee applies (not $25 + $49).
};
