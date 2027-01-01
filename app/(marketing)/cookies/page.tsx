import { publicPageMetadata } from "@/lib/public-page-metadata"
import type { Metadata } from "next"

import { CookieSettingsButton } from "@/components/cookie-consent"
import { LegalPage, type LegalSection } from "@/components/legal-page"
import { LegalTable } from "@/components/legal-table"

export const metadata: Metadata = publicPageMetadata({
  title: "Cookie Policy | VisualCNS",
  description: "How VisualCNS uses cookies and similar technologies across its websites and services.",
  path: "/cookies",
})

const sections: LegalSection[] = [
  {
    id: "what-cookies-are",
    title: "What cookies are",
    content: (
      <p>
        Cookies are small text files stored on your device by a website. Similar technologies, such as browser
        storage, can remember settings or support a session. This policy explains the technologies VisualCNS uses on
        its websites and VisualHQ services.
      </p>
    ),
  },
  {
    id: "essential-technologies",
    title: "Essential cookies",
    content: (
      <>
        <p>These keep the site working, so they do not need your permission.</p>
        <LegalTable
          head={["Name", "What it does", "How long it lasts"]}
          rows={[
            ["vcns_session", "Keeps you signed in", "14 days"],
            ["vcns_consent", "Remembers your cookie choice", "180 days"],
            ["sidebar_state", "Remembers whether the dashboard menu is open", "7 days"],
            ["visualhq-google-oauth-state", "Protects the connection when you link Gmail", "10 minutes"],
            ["visualcns-google-workspace", "Protects the connection when you link Google Drive or Calendar", "10 minutes"],
          ]}
        />
        <p>
          We also use your browser’s storage to keep you signed in, remember settings and drafts, and show pages faster.
          If you start a help chat, your name and email address are kept there so you do not have to type them again.
        </p>
        <p>
          Stripe, Paystack or Polar may set their own cookies when you pay, to process the payment and prevent fraud.
        </p>
      </>
    ),
  },
  {
    id: "analytics-and-third-parties",
    title: "Cookies we ask about first",
    content: (
      <>
        <p>These are used only on our public website, and only if you allow them.</p>
        <LegalTable
          head={["Name", "Type", "What it does", "How long it lasts"]}
          rows={[
            ["_ga, _ga_*", "Analytics", "Google Analytics: counts visitors and shows which pages they use", "Up to 2 years"],
            ["_fbp, _fbc", "Ads", "Meta Pixel: links visits and sign-ups to our ads", "Up to 90 days"],
          ]}
        />
        <p>
          Read how <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google</a> and{" "}
          <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noreferrer">Meta</a> use this data.
        </p>
      </>
    ),
  },
  {
    id: "without-cookies",
    title: "Visit counts without cookies",
    content: (
      <p>
        We also count page visits without cookies, using Vercel Web Analytics and our own counter. Our counter saves the
        page, the site you came from, your country, and the type of device and browser. It does not save your IP address
        or anything that names you.
      </p>
    ),
  },
  {
    id: "your-choices",
    title: "Your choices",
    content: (
      <>
        <p>
          You can change your mind at any time: <CookieSettingsButton className="cursor-pointer text-foreground underline underline-offset-4" />.
          Turning a type off deletes its cookies from our site.
        </p>
        <p>
          You can also block or delete cookies in your browser. Blocking essential cookies may stop you from signing in.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    content: (
      <p>
        We may update this Cookie Policy when our services, providers, or legal obligations change. We will publish
        the revised policy here and update the date above.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    content: (
      <p>
        Questions about cookies or similar technologies can be sent to{" "}
        <a href="mailto:hello@visualcns.com">hello@visualcns.com</a>.
      </p>
    ),
  },
]

export default function CookiesPage() {
  return (
    <LegalPage
      title="Cookie Policy"
      summary="This policy explains the cookies VisualCNS uses, what each one does, and how to turn them off."
      lastUpdated="January 1, 2027"
      sections={sections}
    />
  )
}
