import { publicPageMetadata } from "@/lib/public-page-metadata"
import type { Metadata } from "next"

import { LegalPage, type LegalSection } from "@/components/legal-page"
import { LegalTable, SubprocessorTable } from "@/components/legal-table"

export const metadata: Metadata = publicPageMetadata({
  title: "Privacy Policy | VisualCNS",
  description: "How VisualCNS collects, uses, stores, and protects personal information.",
  path: "/privacy",
})

const sections: LegalSection[] = [
  {
    id: "scope",
    title: "Scope",
    content: (
      <p>
        This Privacy Policy explains how VisualCNS collects, uses, shares, and protects personal information when you
        visit our websites, contact us, use the VisualHQ dashboard, or receive services from us. VisualCNS is the data
        controller for the processing described here unless a client agreement states otherwise. When a company uses our
        services to handle data about its own customers, leads, visitors or staff, that company is the controller and we
        act for it under our <a href="/dpa">Data Processing Addendum</a>.
      </p>
    ),
  },
  {
    id: "information-we-collect",
    title: "Information we collect",
    content: (
      <>
        <p>Depending on how you use our services, we may collect:</p>
        <ul>
          <li>
            <strong>Account information:</strong> your name, email address, profile image, authentication identifier,
            and login information.
          </li>
          <li>
            <strong>Client and project information:</strong> project details, tasks, files, and
            other content you or your organisation provides through the dashboard or during an engagement.
          </li>
          <li>
            <strong>Contact and scheduling information:</strong> information submitted by email, forms, or when you
            book a meeting.
          </li>
          <li>
            <strong>Visitor information:</strong> the visitor’s name, company, phone number or email address if given,
            the person they are visiting, the purpose of the visit, and sign-in and sign-out times.
          </li>
          <li>
            <strong>Connected account information:</strong> data from the plugins you choose to connect, listed under
            Plugins below.
          </li>
          <li>
            <strong>Business contact information:</strong> names, job titles, work email addresses and public profile
            links of people at companies our users want to reach, found on public websites and through data providers.
          </li>
          <li>
            <strong>Payment information:</strong> billing contact, plan and payment history. Our payment providers
            handle full card numbers; we do not store them.
          </li>
          <li>
            <strong>Technical and usage information:</strong> browser and device details, IP address, pages visited,
            referral information, and events needed to operate, secure, and understand use of the services.
          </li>
          <li>
            <strong>Communications preferences:</strong> whether you have subscribed to updates and whether you have
            unsubscribed.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "how-we-use-information",
    title: "How we use information",
    content: (
      <>
        <p>We use personal information to:</p>
        <ul>
          <li>create and manage accounts and authenticate users;</li>
          <li>deliver projects, support clients, and provide requested products or services;</li>
          <li>respond to enquiries, schedule meetings, and send service communications;</li>
          <li>send updates and marketing communications where permitted, with an option to unsubscribe;</li>
          <li>maintain security, prevent abuse, diagnose problems, and improve our services; and</li>
          <li>comply with legal obligations and enforce our agreements.</li>
        </ul>
        <p>Our legal reasons for doing this are:</p>
        <LegalTable
          head={["Reason", "When it applies"]}
          rows={[
            ["Contract", "Running your account, delivering services, plugins you connect, payments and support"],
            ["Consent", "Google Analytics and Meta ad cookies, and marketing emails where the law asks for it"],
            ["Legitimate interests", "Security, preventing abuse, fixing problems, cookie-free visit counts, and business contact research"],
            ["Legal duty", "Tax, accounting and lawful requests from authorities"],
          ]}
        />
      </>
    ),
  },
  {
    id: "plugins",
    title: "Plugins",
    content: (
      <>
        <p>We only get data from these accounts if you connect them:</p>
        <LegalTable
          head={["Plugin", "Data we use", "What for"]}
          rows={[
            ["Gmail", "Your email address and permission to send. We cannot read a company’s Gmail inbox.", "Sending email you write or approve"],
            ["Google Calendar", "Events on calendars you own", "Showing your events, and adding or changing bookings when you connect Gmail"],
            ["Google Drive", "Only the files you pick", "Importing them into Documents"],
            ["Google Analytics", "Website visit reports", "Showing reports and insights"],
            ["Google Business", "Your listing, reviews and statistics", "Showing and answering reviews, and reports"],
            ["Google Ads", "Ad account details, ads and results", "Running ads and showing results"],
            ["Meta Ads", "Ad account details, ads and results", "Running ads and showing results"],
            ["Social accounts", "Profile, posts, comments, messages and statistics", "Publishing, replying and reports"],
            ["Slack, Teams and Zapier", "Visitor sign-in details", "Sending visitor alerts where you ask us to"],
          ]}
        />
        <p>
          Access keys for Google accounts you connect directly are encrypted before we store them. SocialAPI and Zernio
          hold the connection for social accounts, Google Business, Google Ads and Meta Ads. Some insights send plugin
          data, such as visit totals or the text of comments and reviews, to our AI provider.
        </p>
        <p>
          You can disconnect a plugin on the Plugins page, which removes the connection. Files and records you already
          imported stay until you delete them. You can also remove our access in your{" "}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">Google account</a> or the
          settings of the other service.
        </p>
        <p>
          VisualCNS’s use and transfer of information received from Google APIs to any other app will adhere to the{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
            Google API Services User Data Policy
          </a>, including the Limited Use requirements. We do not use it for advertising or sell it.
        </p>
      </>
    ),
  },
  {
    id: "service-providers",
    title: "Service providers and sharing",
    content: (
      <>
        <p>
          We do not sell personal information for money. We share information only when needed to operate our services,
          follow your instructions, complete a business transaction, protect rights and safety, or comply with law.
        </p>
        <p>These providers handle data for us. Which ones are used depends on the features you use:</p>
        <SubprocessorTable />
        <p>
          If you allow it, our public website also uses Google Analytics to count visits and Meta to measure our ads. If
          you allow ad cookies and then create a company, we send Meta a scrambled (hashed) copy of your name and email
          address, with your IP address and browser details, to match the sign-up to an ad. See the{" "}
          <a href="/cookies">Cookie Policy</a>.
        </p>
        <p>
          We may also share information with professional advisers, contractors working under confidentiality
          obligations, regulators, courts, or law-enforcement authorities where legally required.
        </p>
      </>
    ),
  },
  {
    id: "ai-and-web-research",
    title: "AI and web research",
    content: (
      <>
        <p>
          We use third-party AI and research tools to provide features and carry out service work. These include OpenAI
          for AI-powered responses and analysis and Firecrawl for web research. We may also use Anthropic’s Claude in
          our service work. Depending on the feature or work requested, information you provide and relevant website
          content may be sent to these providers for processing. When you choose Claude, Gemini, DeepSeek, Muse, Kimi, MiniMax or Qwen
          in Gaia, OpenRouter routes your chat history, attachments and relevant workspace information to the
          provider serving that model.
        </p>
        <p>
          Please do not submit sensitive personal information to an AI feature unless it is needed for your request.
          Each provider may process information under its own privacy terms.
        </p>
      </>
    ),
  },
  {
    id: "international-transfers",
    title: "International transfers",
    content: (
      <p>
        We are based in Nigeria and the United States, and many of our providers are in the United States, so your
        information may be handled outside your own country. Where personal information is transferred internationally,
        we use appropriate contractual, organisational, and technical safeguards required by applicable law. For
        information from the European Economic Area, the United Kingdom or Switzerland, these include the European
        Commission’s Standard Contractual Clauses where they are needed. Firebase
        Authentication is operated from data centres in the United States, while other Firebase services may use
        Google infrastructure in multiple locations.
      </p>
    ),
  },
  {
    id: "retention",
    title: "How long we keep information",
    content: (
      <p>
        We retain personal information only for as long as reasonably necessary for the purpose for which it was
        collected, including while an account or client engagement remains active, and afterward where needed for
        security, recordkeeping, dispute resolution, or legal compliance. Retention periods vary by the type of data
        and our contractual and legal obligations.
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    content: (
      <p>
        We use reasonable technical and organisational measures designed to protect personal information against
        unauthorised access, loss, misuse, or alteration. No online service is completely secure, so you should also
        protect your account credentials and contact us promptly if you suspect unauthorised access.
      </p>
    ),
  },
  {
    id: "your-rights",
    title: "Your privacy rights",
    content: (
      <>
        <p>
          Depending on applicable law and the circumstances, you may have rights to request access to, correction of,
          deletion of, restriction of, or portability of your personal information; to object to certain processing;
          and to withdraw consent. Withdrawing consent does not affect processing already carried out lawfully.
        </p>
        <p>
          To make a request, email <a href="mailto:hello@visualcns.com">hello@visualcns.com</a>. We may need to verify
          your identity before completing a request. You may also lodge a complaint with the{" "}
          <a href="https://ndpc.gov.ng" target="_blank" rel="noreferrer">
            Nigeria Data Protection Commission
          </a>
          . If you live in the European Economic Area, the United Kingdom or Switzerland, you may complain to your local
          data protection authority instead.
        </p>
        <p>
          We answer requests within one month, or tell you if we need longer. If a company put your information into our
          service, we may pass your request to that company. If you are a business contact found by our lead tools, you
          can ask us to remove you at the same address.
        </p>
      </>
    ),
  },
  {
    id: "marketing",
    title: "Marketing communications",
    content: (
      <p>
        If you agree to receive periodic emails, we may send product news, company updates, and relevant offers. You
        can unsubscribe through the link in any marketing email or by contacting us. We may still send essential
        messages about your account, security, or active services.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children’s privacy",
    content: (
      <p>
        Our websites and business services are not directed to children under 18, and we do not knowingly collect
        personal information from children through them. If you believe a child has provided personal information,
        contact us so we can review and address it.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    content: (
      <p>
        We may update this policy as our services, providers, or legal obligations change. We will publish the revised
        policy here and update the date above. We will provide additional notice when a material change requires it.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    content: (
      <p>
        Privacy questions and requests can be sent to{" "}
        <a href="mailto:hello@visualcns.com">hello@visualcns.com</a> or by post to Plot 1 Block, Marwa Bus Stop, 128 Remi
        Olowude St, Lekki Phase I, Lekki 105102, Lagos, Nigeria, or to our US office at 30 N Gould St Ste R,
        Sheridan, WY 82801, USA.
      </p>
    ),
  },
]

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      summary="This policy explains what information VisualCNS handles, why we use it, and the choices available to you."
      lastUpdated="January 1, 2027"
      sections={sections}
    />
  )
}
