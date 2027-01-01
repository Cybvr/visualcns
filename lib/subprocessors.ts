/** Companies that handle personal data for us. Shown in the Privacy Policy and the DPA; add new ones here. */
export type Subprocessor = { name: string; purpose: string; data: string; href: string }

export const subprocessors: Subprocessor[] = [
  { name: "Google Firebase", purpose: "Sign-in, database and file storage", data: "Accounts and all content kept in the service", href: "https://firebase.google.com/support/privacy" },
  { name: "Vercel", purpose: "Website hosting, custom domains and visit counts", data: "Requests, IP addresses and page visits", href: "https://vercel.com/legal/privacy-policy" },
  { name: "Cloudinary", purpose: "Image and video storage", data: "Uploaded media", href: "https://cloudinary.com/privacy" },
  { name: "Resend", purpose: "Sending and receiving email", data: "Email addresses and message content", href: "https://resend.com/legal/privacy-policy" },
  { name: "OpenAI", purpose: "AI writing, images, chat and analysis", data: "Prompts, chats, attachments and the workspace content they need", href: "https://openai.com/policies/privacy-policy/" },
  { name: "OpenRouter", purpose: "Passing chats and image requests to other AI models, and to the company running the model you pick", data: "Prompts, chats, attachments and the workspace content they need", href: "https://openrouter.ai/privacy" },
  { name: "Meta AI", purpose: "AI video", data: "Video prompts and source images", href: "https://www.facebook.com/privacy/policy/" },
  { name: "Firecrawl", purpose: "Web research, business search and finding contact details, using data partners", data: "Websites, search terms, and business contacts’ names and companies", href: "https://www.firecrawl.dev/privacy-policy" },
  { name: "Apollo", purpose: "Finding business contacts", data: "Company domains and business contacts", href: "https://www.apollo.io/privacy-policy" },
  { name: "Hunter", purpose: "Finding business email addresses", data: "Company domains and business contacts", href: "https://hunter.io/privacy-policy" },
  { name: "SocialAPI", purpose: "Connecting social accounts and Google Business", data: "Profiles, posts, comments, messages, reviews and statistics", href: "https://social-api.ai" },
  { name: "Zernio", purpose: "Connecting Meta Ads and Google Ads", data: "Ad account details, ads and results", href: "https://zernio.com" },
  { name: "Stripe", purpose: "Payments", data: "Billing contact and payment details", href: "https://stripe.com/privacy" },
  { name: "Paystack", purpose: "Payments", data: "Billing contact and payment details", href: "https://paystack.com/privacy" },
  { name: "Polar", purpose: "Payments and subscriptions", data: "Billing contact and payment details", href: "https://polar.sh/legal/privacy" },
]
