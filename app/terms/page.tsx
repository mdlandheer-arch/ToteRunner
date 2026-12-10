import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { siteConfig, hubs, packages, cancellationPolicy, damageFees, legalLastUpdated } from "@/lib/site-config";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/terms",
  title: "Terms & Conditions for Tote Rentals",
  description: `The terms that apply to renting moving totes from ${siteConfig.name}.`,
});

export default function TermsPage() {
  return (
    <main id="main" tabIndex={-1} className="focus:outline-none">
      <Header />
      <div className="mx-auto max-w-3xl px-5 py-16">
        <h1 className="text-3xl font-bold text-ink">Terms & Conditions</h1>
        <p className="mt-2 text-sm text-ink/70">Last updated: {legalLastUpdated}</p>

        <div className="prose prose-sm mt-8 max-w-none text-ink/80">
          <h2>1. Agreement to these terms</h2>
          <p>
            By booking a rental with {siteConfig.legalName}, you agree to these terms. If you&rsquo;re
            booking on behalf of someone else, you confirm you have the authority to agree to these
            terms for that booking.
          </p>

          <h2>2. What we provide</h2>
          <p>
            {siteConfig.legalName} rents reusable plastic moving totes and optional accessories (hand
            trucks, dollies, label kits). We deliver totes to the address you provide, and pick them
            up from that same address (or a new address you&rsquo;ve confirmed with us in writing)
            after your rental period.
          </p>

          <h2>3. Rental period</h2>
          <p>
            Each package includes a base rental period of {packages[0]?.days ?? 14} days. Rentals
            longer than the base period are charged a per-day rate that varies by package size and is
            listed on our pricing page and shown in the estimate on your reservation request. Totes not returned or made available for pickup by the
            end of the rental period (including any paid extension) may continue to accrue charges at
            our posted daily rate until pickup is completed.
          </p>
          <p>
            If you build your own package, you choose the number of totes and the rental length. A
            custom package is billed in whole weeks, so a partial week counts as a full week, and
            the price is shown in the estimate on your reservation request.
          </p>

          <h2>4. Pricing, payment, and delivery fees</h2>
          <p>
            Package prices are listed on our pricing page and shown on your reservation request, and
            include delivery and pickup within {siteConfig.freeDeliveryRadiusMiles} miles of{" "}
            {hubs.map((h) => h.name).join(" or ")}. Addresses beyond that radius are
            charged an additional delivery fee of ${siteConfig.perMileFeeBeyondRadius.toFixed(2)} per
            mile beyond the free radius, estimated on your reservation request from the zip code you
            provide and confirmed before you pay. Submitting a reservation request does not charge you — once we confirm
            availability we&rsquo;ll send payment details, and your dates are held when payment is received.
            Custom packages include the same delivery, pickup, labels, and dollies as our standard
            packages, with the number of dollies set by the tote count.
          </p>

          <h2>5. Cancellations and changes</h2>
          <p>
            Cancel at least {cancellationPolicy.freeCancellationHours} hours before your scheduled
            delivery and there is no charge. Cancel within {cancellationPolicy.freeCancellationHours}{" "}
            hours of delivery and a ${cancellationPolicy.lateCancellationFee} fee applies. If the
            totes have already been delivered, a ${cancellationPolicy.postDeliveryRestockingFee}{" "}
            fee applies to cover the delivery and return trip. Only one cancellation fee applies to
            a reservation. To request a date change, contact us as early as possible; changes are
            accommodated subject to availability.
          </p>

          <h2>6. Condition, weight limits, and prohibited items</h2>
          <p>
            Totes are rated for up to approximately 60 lbs each. Overloading a tote may cause damage
            and can void replacement coverage under Section 7. Totes may not be used to transport
            hazardous materials, perishable food, live animals, firearms, or any illegal items.
          </p>

          <h2>7. Lost, damaged, or unreturned totes</h2>
          <p>
            You&rsquo;re responsible for our totes and any rented accessories during your rental
            period. A replacement fee of ${damageFees.perTote} per tote (and ${damageFees.perAccessory}{" "}
            per accessory) applies for items that are lost, stolen, or damaged beyond normal wear and
            tear. Totes not returned or
            made available for pickup within 14 days of the scheduled pickup date may be billed at
            full replacement value.
          </p>

          <h2>8. Delivery and pickup logistics</h2>
          <p>
            We&rsquo;ll send a delivery window by text or email before your scheduled date. You don&rsquo;t
            need to be present for delivery or pickup if you provide a safe, accessible drop-off/pickup
            location when you book (for example, a garage, porch, or building lobby). We&rsquo;re not
            responsible for delays caused by inaccurate address information, blocked access, or
            circumstances outside our control (see Section 10).
          </p>

          <h2>9. Cleanliness</h2>
          <p>
            Totes are hand washed before delivery. Please return totes free of food debris, liquids, or
            hazardous residue. A ${damageFees.cleaning} cleaning fee may apply for totes returned in a
            condition requiring more than standard cleaning.
          </p>

          <h2>10. Force majeure</h2>
          <p>
            We&rsquo;re not liable for delays or failure to perform caused by events beyond our
            reasonable control, including severe weather, road closures, natural disasters, or other
            circumstances that make delivery or pickup impracticable. We&rsquo;ll make reasonable
            efforts to reschedule as soon as conditions allow.
          </p>

          <h2>11. Assumption of risk</h2>
          <p>
            You&rsquo;re responsible for safely lifting, stacking, and transporting totes. {siteConfig.legalName}{" "}
            is not responsible for injury resulting from improper lifting, stacking, or transport of
            totes by you or others assisting with your move.
          </p>

          <h2>12. Indemnification</h2>
          <p>
            You agree to reimburse {siteConfig.legalName} for any loss, claim, or damage arising from your
            misuse of the totes or violation of these terms, to the extent permitted by Michigan law.
          </p>

          <h2>13. Dispute resolution and governing law</h2>
          <p>
            These terms are governed by the laws of the State of Michigan. If a problem comes up,
            contact us first at <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a> and we
            will work with you in good faith to resolve it. If we can&rsquo;t, either of us may bring
            the claim in the courts of Kent County, Michigan, including small claims court where the
            amount qualifies.
          </p>

          <h2>14. Changes to these terms</h2>
          <p>
            We may update these terms from time to time; the &quot;Last updated&quot; date above
            reflects the latest version. Continuing to use our services after a change means you
            accept the updated terms.
          </p>

          <h2>15. Contact</h2>
          <p>
            Questions about these terms? Email{" "}
            <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a> or call{" "}
            <a href={`tel:+1${siteConfig.phone.replace(/\D/g, "")}`}>{siteConfig.phone}</a>.
          </p>
        </div>
      </div>
      <Footer />
    </main>
  );
}
