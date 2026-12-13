import { faqs } from "@/lib/faqs";
import { FAQSchema } from "@/components/StructuredData";

export default function FAQ() {
  return (
    <div className="space-y-3">
      <FAQSchema faqs={faqs} />
      {faqs.map((f) => (
        <details key={f.q} className="card-edge group rounded-lg border border-line bg-white px-4 py-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-medium text-ink">
            {f.q}
            <svg aria-hidden="true" viewBox="0 0 16 16" className="faq-icon ml-4 h-4 w-4 shrink-0 text-crate" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 8h10" /><path className="faq-v" d="M8 3v10" /></svg>
          </summary>
          <p className="mt-3 text-base text-ink/70">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
