import { publicPageMetadata } from "@/lib/public-page-metadata"
import type { Metadata } from "next"

import { LegalPage, type LegalSection } from "@/components/legal-page"

export const metadata: Metadata = publicPageMetadata({
  title: "Terms of Service | VisualCNS",
  description: "The terms that govern access to VisualCNS websites, products, and services.",
  path: "/terms",
})

const sections: LegalSection[] = [
  {
    id: "agreement",
    title: "Agreement to these terms",
    content: (
      <>
        <p>
          These Terms of Service govern your access to and use of VisualCNS websites, the VisualHQ client dashboard,
          and any related online services we make available. By accessing or using them, you agree to these terms.
        </p>
        <p>
          If you use our services on behalf of a company or other organisation, you confirm that you have authority
          to bind that organisation to these terms.
        </p>
      </>
    ),
  },
  {
    id: "services",
    title: "Our services",
    content: (
      <>
        <p>
          VisualCNS provides strategy, design, software development, content, marketing, support, and related
          professional services. Information on this website describes our general capabilities and is not a binding
          offer or guarantee of any particular result.
        </p>
        <p>
          Paid client work is governed by the proposal, statement of work, order form, or other written agreement
          accepted by VisualCNS and the client. If that agreement conflicts with these terms, the client agreement
          controls for that work.
        </p>
      </>
    ),
  },
  {
    id: "accounts",
    title: "Accounts and access",
    content: (
      <>
        <p>
          You must provide accurate account information and keep your login credentials secure. You are responsible
          for activity carried out through your account unless you promptly tell us that it has been compromised.
        </p>
        <p>
          We may restrict or suspend access when reasonably necessary to protect users, secure our systems, comply
          with law, or address a breach of these terms.
        </p>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    content: (
      <>
        <p>You may not use our websites or services to:</p>
        <ul>
          <li>break the law, infringe another person’s rights, or facilitate fraud or abuse;</li>
          <li>upload malicious code or attempt to disrupt, bypass, probe, or gain unauthorised access to our systems;</li>
          <li>misrepresent your identity or your authority to act for another person or organisation;</li>
          <li>scrape, copy, or exploit the services in a way that materially burdens our infrastructure; or</li>
          <li>use content or access obtained through the services for unlawful or harmful purposes.</li>
        </ul>
      </>
    ),
  },
  {
    id: "content-and-rights",
    title: "Content and intellectual property",
    content: (
      <>
        <p>
          VisualCNS and its licensors own the website, software, branding, and content we provide, except for material
          clearly identified as belonging to someone else. These terms do not transfer ownership of that material to
          you.
        </p>
        <p>
          You retain ownership of files, information, and other content you provide. You give us permission to host,
          process, copy, and display that content only as reasonably needed to provide, secure, and support the
          services. Ownership of deliverables created for a client is governed by the applicable client agreement.
        </p>
      </>
    ),
  },
  {
    id: "third-parties",
    title: "Third-party services",
    content: (
      <p>
        Our services may integrate with or link to third-party services. Those services are operated under their own
        terms and privacy practices. We are not responsible for third-party products or content that we do not
        control.
      </p>
    ),
  },
  {
    id: "plugins",
    title: "Plugins and connected accounts",
    content: (
      <>
        <p>
          You can connect accounts such as Gmail, Google Analytics, Google Drive, Google Calendar, Google Business,
          Google Ads, Meta Ads and social media accounts. Only connect an account you own or are allowed to manage.
        </p>
        <p>
          When you connect one, you allow us to read its data and take the actions you ask for, such as sending an
          email, publishing a post, replying to a message or running an ad. Your use of that account must also follow
          its provider’s own rules, and you are responsible for what you publish, send and spend through it.
        </p>
        <p>
          You can disconnect a plugin at any time on the Plugins page. A provider may change or end its connection, and
          a plugin may stop working as a result. The <a href="/privacy#plugins">Privacy Policy</a> lists the data each
          plugin uses.
        </p>
      </>
    ),
  },
  {
    id: "ai-features",
    title: "AI features",
    content: (
      <p>
        Gaia and other AI features can make mistakes. Check what they produce before you rely on it, publish it or send
        it. Do not use them to make decisions about a person that have legal or similarly serious effects.
      </p>
    ),
  },
  {
    id: "data-processing",
    title: "Personal data you bring to the service",
    content: (
      <>
        <p>
          When you use the service to handle personal data about other people, such as your customers, leads, visitors or
          staff, you decide why and how it is used and we process it for you. Our{" "}
          <a href="/dpa">Data Processing Addendum</a> applies to that processing and is part of these terms.
        </p>
        <p>
          You must have a lawful reason to collect and share that data, tell people what they need to know, and follow
          the marketing and privacy laws that apply to you. This includes contacts found with our lead tools.
        </p>
      </>
    ),
  },
  {
    id: "communications",
    title: "Information and emails",
    content: (
      <>
        <p>
          We collect information you provide when you create an account, complete a form, contact us, or use visitor
          sign-in. This may include your name, email address, company, phone number, and visit details. Our{" "}
          <a href="/privacy">Privacy Policy</a> explains how we use and share that information.
        </p>
        <p>
          We may email you about your account, visitor sign-ins, enquiries, and services you request. We may also send
          updates and offers where permitted. You can unsubscribe from marketing emails using the link in the message
          or by contacting us; account, security, and service emails may still be sent.
        </p>
      </>
    ),
  },
  {
    id: "availability",
    title: "Availability and warranties",
    content: (
      <p>
        We work to keep our online services secure and available, but they may occasionally be interrupted, changed,
        or withdrawn. To the extent permitted by law, online services are provided on an “as available” basis without
        warranties that they will always be uninterrupted, error-free, or suitable for every purpose.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Liability",
    content: (
      <>
        <p>
          To the extent permitted by law, VisualCNS is not liable for indirect, incidental, special, or consequential
          losses arising from use of the online services. Nothing in these terms excludes or limits liability that
          cannot lawfully be excluded or limited.
        </p>
        <p>
          Any liability connected with paid professional services is governed by the applicable client agreement.
        </p>
      </>
    ),
  },
  {
    id: "governing-law",
    title: "Governing law",
    content: (
      <p>
        These terms are governed by the laws of the Federal Republic of Nigeria. Courts with jurisdiction in Lagos,
        Nigeria will have jurisdiction over disputes relating to these terms, unless applicable law requires
        otherwise.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    content: (
      <p>
        We may update these terms as our services or legal obligations change. We will post the revised terms here
        and update the date above. If a change materially affects your rights, we will provide additional notice when
        reasonably required.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    content: (
      <p>
        Questions about these terms can be sent to{" "}
        <a href="mailto:hello@visualcns.com">hello@visualcns.com</a> or by post to Plot 1 Block, Marwa Bus Stop, 128 Remi
        Olowude St, Lekki Phase I, Lekki 105102, Lagos, Nigeria, or to our US office at 30 N Gould St Ste R,
        Sheridan, WY 82801, USA.
      </p>
    ),
  },
]

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      summary="These terms explain the rules for using VisualCNS websites, accounts, products, and online services."
      lastUpdated="January 1, 2027"
      sections={sections}
    />
  )
}
