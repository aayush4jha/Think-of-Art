import type { Metadata } from "next"
import Link from "next/link"
import { getFaqs } from "@/server/queries/content"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Markdown } from "@/components/common/markdown"
import { JsonLd } from "@/components/common/json-ld"
import { slugify } from "@/lib/format"

export const metadata: Metadata = { title: "Help & FAQ", description: "Answers about buying art, payments, shipping, returns and selling on Think Of Art.", alternates: { canonical: "/faq" } }

export default async function FaqPage() {
  const faqs = await getFaqs()
  const groups = [...new Set(faqs.map((f) => f.category))]
  return (
    <div className="container-page max-w-4xl pt-12 pb-16">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer_markdown } })) }} />
      <h1 className="display-lg">Help & FAQ</h1>
      <nav className="mt-6 flex flex-wrap gap-2" aria-label="FAQ sections">{groups.map((g) => <a key={g} href={`#${slugify(g)}`} className="border border-hairline bg-white px-3 py-1.5 text-sm hover:border-ink">{g}</a>)}</nav>
      {groups.map((g) => (
        <section key={g} id={slugify(g)} className="mt-12 scroll-mt-40">
          <h2 className="display-sm mb-2">{g}</h2>
          <Accordion type="multiple">
            {faqs.filter((f) => f.category === g).map((f) => (
              <AccordionItem key={f.id} value={f.id}>
                <AccordionTrigger className="text-left text-[15px] font-medium hover:no-underline">{f.question}</AccordionTrigger>
                <AccordionContent><Markdown className="text-[15px]">{f.answer_markdown}</Markdown></AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
      <p className="mt-14 text-stone">Still have a question? <Link href="/contact" className="link-underline text-ink">Contact us</Link>.</p>
    </div>
  )
}
