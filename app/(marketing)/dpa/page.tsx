import { publicPageMetadata } from "@/lib/public-page-metadata"
import type { Metadata } from "next"

import { LegalPage, type LegalSection } from "@/components/legal-page"
import { LegalTable, SubprocessorTable } from "@/components/legal-table"

export const metadata: Metadata = publicPageMetadata({
  title: "Data Processing Addendum | VisualCNS",
  description: "How VisualCNS processes personal data for the companies that use it.",
  path: "/dpa",
})

const sections: LegalSection[] = [
  {
    id: "scope",
    title: "Scope",
    content: (
      <>
        <p>
          This addendum is part of the <a href="/terms">Terms of Service</a> between VisualCNS (Visual Core Nine Systems) and the company using our services. It applies when we process personal data for that company.
        </p>
        <p>
          The company is the controller, or acts for one. VisualCNS is the processor. “Data protection law” means the laws that apply to this processing, including the EU and UK GDPR and the Nigeria Data Protection Act 2023. Words such as “personal data”, “controller” and “processor” have the meaning those laws give them.
        </p>
        <p>
          It does not cover data we handle for our own purposes, such as account and billing records. The <a href="/privacy">Privacy Policy</a> covers that.
        </p>
      </>
    ),
  },
  {
    id: "details",
    title: "What we process",
    content: (
      <>
        <LegalTable
          head={["Topic", "Details"]}
          rows={[
            ["Purpose", "Providing, securing and supporting the services the company uses"],
            ["How long", "While the company uses the services, and until the data is deleted as set out below"],
            ["What we do with it", "Collect, store, organise, analyse, display, send, publish and delete it, including with AI features and plugins the company uses"],
            ["People", "The company’s staff, customers, leads, business contacts, visitors, and people who contact it by email or social media"],
            ["Data", "Names, contact details, job titles, company, messages, comments, reviews, files, bookings, visit records, orders, invoices and usage data"],
            ["Sensitive data", "Not needed by the services. The company should not add it unless we agree in writing"],
          ]}
        />
      </>
    ),
  },
  {
    id: "instructions",
    title: "The company’s instructions",
    content: (
      <>
        <p>
          We process personal data only on the company’s documented instructions, unless the law requires otherwise. The terms, this addendum, and what the company’s users set up or ask for in the service are those instructions. Connecting a plugin is an instruction to exchange data with that service.
        </p>
        <p>
          We will tell the company if we think an instruction breaks data protection law. The company is responsible for having a lawful reason for the processing and for giving people the information they are owed.
        </p>
      </>
    ),
  },
  {
    id: "confidentiality",
    title: "Confidentiality",
    content: (
      <>
        <p>
          We limit access to people who need it for their work and who are bound to keep the data confidential.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    content: (
      <>
        <p>
          We use technical and organisational measures suited to the risk, including:
        </p>
        <ul>
          <li>encrypted connections to our website and services;</li>
          <li>sign-in checks and role-based access for team members;</li>
          <li>checks that keep each company’s records separate from other companies’;</li>
          <li>encryption of stored access keys for Google accounts connected directly to us; and</li>
          <li>limits on which of our staff can reach company data.</li>
        </ul>
        <p>
          We may change these measures as long as the level of protection does not drop.
        </p>
      </>
    ),
  },
  {
    id: "subprocessors",
    title: "Subprocessors",
    content: (
      <>
        <p>
          The company gives us general permission to use the providers below. We remain responsible for their work, and we require data protection terms from them that give the protection data protection law asks for.
        </p>
        <SubprocessorTable />
        <p>
          We will update this list before a new provider starts handling company data, and email companies that have asked for notice at <a href="mailto:hello@visualcns.com">hello@visualcns.com</a>. A company may object on reasonable data protection grounds within 14 days of the update. If we cannot settle the objection, the company may stop using the affected service.
        </p>
        <p>
          Services the company connects itself, such as Google, Meta, Slack, Teams or Zapier, act under the company’s own agreement with them and are not our subprocessors for that use.
        </p>
      </>
    ),
  },
  {
    id: "transfers",
    title: "International transfers",
    content: (
      <>
        <p>
          Personal data may be processed in Nigeria, the United States and other countries where we or our subprocessors work.
        </p>
        <p>
          Where the GDPR restricts a transfer to us, the European Commission’s Standard Contractual Clauses (Decision 2021/914) are part of this addendum. Module Two applies when the company is a controller and Module Three when it is a processor. For those clauses:
        </p>
        <ul>
          <li>the company is the exporter and VisualCNS is the importer;</li>
          <li>Clause 7 applies, and the optional wording in Clause 11 does not;</li>
          <li>Option 2 of Clause 9 applies, with 14 days’ notice;</li>
          <li>Irish law applies and the courts of Ireland decide disputes under Clauses 17 and 18;</li>
          <li>the supervisory authority is the one responsible for the company under Clause 13; and</li>
          <li>the sections above on what we process, security and subprocessors complete the annexes.</li>
        </ul>
        <p>
          For UK data, the UK International Data Transfer Addendum applies to those clauses. For Swiss data, they apply with the changes Swiss law requires. If these clauses conflict with anything else we have agreed, the clauses come first.
        </p>
      </>
    ),
  },
  {
    id: "requests",
    title: "Helping with requests",
    content: (
      <>
        <p>
          If someone contacts us about their data and we process it for a company, we will pass the request to that company and will not answer it ourselves unless told to or required by law.
        </p>
        <p>
          We will give reasonable help with requests from people, impact assessments and questions from regulators, taking into account the information we have.
        </p>
      </>
    ),
  },
  {
    id: "breaches",
    title: "Data breaches",
    content: (
      <>
        <p>
          We will tell the company without undue delay after we become aware of a breach of its personal data. We will share what we know about what happened, the data and people affected, and what we are doing about it, and add more as we learn it.
        </p>
      </>
    ),
  },
  {
    id: "deletion",
    title: "Return and deletion",
    content: (
      <>
        <p>
          When the company stops using the services, it can ask us to return or delete its personal data by emailing <a href="mailto:hello@visualcns.com">hello@visualcns.com</a>. We will do so within 30 days of the request, unless the law requires us to keep a copy. Any copy left in backups stays protected until it is overwritten.
        </p>
      </>
    ),
  },
  {
    id: "audits",
    title: "Checks and audits",
    content: (
      <>
        <p>
          We will give the company the information it needs to show that this addendum is being followed. If that is not enough, the company may carry out an audit, or appoint an independent auditor bound by confidentiality, once a year with 30 days’ notice. An audit may happen sooner after a breach or when a regulator asks for it.
        </p>
      </>
    ),
  },
  {
    id: "general",
    title: "General",
    content: (
      <>
        <p>
          If this addendum conflicts with the Terms of Service, this addendum comes first for personal data. The limits of liability in our agreement apply to it, except where the law or the Standard Contractual Clauses do not allow that.
        </p>
      </>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    content: (
      <>
        <p>
          For questions or a signed copy, email <a href="mailto:hello@visualcns.com">hello@visualcns.com</a> or write to Plot 1 Block, Marwa Bus Stop, 128 Remi Olowude St, Lekki Phase I, Lekki 105102, Lagos, Nigeria.
        </p>
      </>
    ),
  },
]

export default function DpaPage() {
  return (
    <LegalPage
      title="Data Processing Addendum"
      summary="These terms apply when VisualCNS handles personal data for a company that uses our services."
      lastUpdated="January 1, 2027"
      sections={sections}
    />
  )
}
