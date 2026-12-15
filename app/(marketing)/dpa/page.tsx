import { publicPageMetadata } from "@/lib/public-page-metadata"
import type { Metadata } from "next"

export const metadata: Metadata = publicPageMetadata({
  title: "Data Processing Addendum | VisualCNS",
  description: "Data processing terms for VisualCNS companies.",
  path: "/dpa",
})

export default function DpaPage() {
  return <main className="mx-auto max-w-3xl px-6 py-16"><h1 className="text-3xl font-semibold">Data Processing Addendum</h1><p className="mt-3 text-sm text-muted-foreground">Effective September 13, 2026</p><div className="mt-10 space-y-7 text-sm leading-7"><section><h2 className="font-semibold">1. Scope</h2><p className="mt-2">This addendum applies when VisualCNS processes personal data on behalf of a company using VisualCNS.</p></section><section><h2 className="font-semibold">2. Processing instructions</h2><p className="mt-2">The company determines the purposes and means of processing. VisualCNS processes company data only to provide, secure, support, and improve the service at the company’s documented direction.</p></section><section><h2 className="font-semibold">3. Security and subprocessors</h2><p className="mt-2">VisualCNS maintains access controls, company isolation, auditability, backups, and incident response processes appropriate to the service. Service providers may process data only to provide infrastructure, email, analytics, or AI capabilities required by the company.</p></section><section><h2 className="font-semibold">4. Requests and deletion</h2><p className="mt-2">VisualCNS assists with data export and deletion requests through the company controls. Contact <a className="underline" href="mailto:hello@visualcns.com">hello@visualcns.com</a> for a formal request or amendment.</p></section></div></main>
}
