export interface SolutionItem {
  title: string
  body: string
}

export interface SolutionFaq {
  question: string
  answer: string
}

export interface Solution {
  slug: string
  name: string
  /** Short line used in lists and metadata. */
  description: string
  /** The banner's headline above the description. */
  headline: string
  /** What the solution is and why it matters, one string per paragraph. */
  body: string[]
  /** Concrete capabilities covered by this solution. */
  highlights: SolutionItem[]
  /** How a business typically uses it in practice. */
  steps: SolutionItem[]
  /** Real questions business owners ask before getting started. */
  faqs: SolutionFaq[]
  /** Related guide or tool. */
  outro: { ctaLabel: string; ctaHref: string }
}

export const solutions: Solution[] = [
  {
    slug: "websites",
    name: "Websites",
    description: "Build a fast, clear site where customers can see your work, pricing and how to book.",
    headline: "A website that gives people what they need to buy.",
    body: [
      "Social profiles are great for discovery, but they make it hard to find the basics. When someone is ready to buy, they want to see what you offer, roughly what it costs, where you are and how to reach you without scrolling through old posts or waiting on a DM.",
      "Most small business sites either cost too much to build or sit unfinished because every small change requires a developer. That leaves businesses leaning entirely on Instagram or WhatsApp and losing people who just want clear answers upfront.",
      "With VisualCNS Sites, you can put a clean website live without wrestling with plugins or separate hosting. Start from a template, add your services and photos, connect your domain, and send contact and booking enquiries straight into your dashboard inbox.",
    ],
    highlights: [
      {
        title: "Ready-made starting points",
        body: "Pick a layout built for real businesses, then swap in your own text, photos, services and branding.",
      },
      {
        title: "Clear service and pricing pages",
        body: "Lay out what you sell, typical turnaround times, service areas and booking details so buyers do not have to guess.",
      },
      {
        title: "Mobile-first and hosted",
        body: "Every page adapts cleanly to phones, tablets and desktops, with hosting included so there is no separate server to manage.",
      },
      {
        title: "Enquiries land in one inbox",
        body: "Contact and booking form submissions go directly into your VisualCNS dashboard so nothing gets buried in email threads.",
      },
    ],
    steps: [
      {
        title: "Pick a template or start blank",
        body: "Choose a structure close to your business and focus on the pages customers actually check before buying.",
      },
      {
        title: "Add your real business details",
        body: "Drop in your services, photos, opening hours and prices. Preview how it reads on mobile before anyone sees it.",
      },
      {
        title: "Connect your domain and publish",
        body: "Point your own domain when you are ready and start sending traffic from Google Maps, social bios and ads.",
      },
    ],
    faqs: [
      {
        question: "Do I need a developer or separate hosting?",
        answer: "No. VisualCNS hosts the site for you and gives you a visual editor to make updates whenever your business changes.",
      },
      {
        question: "Can I connect my own domain name?",
        answer: "Yes. You can connect a custom domain like yourbusiness.com so customers see a clean, branded web address.",
      },
      {
        question: "What pages should I launch with first?",
        answer: "Start with a clear homepage, a services or pricing page, a few examples of your work and a simple contact or booking page.",
      },
    ],
    outro: { ctaLabel: "What to put on your website", ctaHref: "/blog/your-website-is-your-first-impression" },
  },
  {
    slug: "website-management",
    name: "Website management",
    description: "Update prices, hours, offers and pages whenever your business changes.",
    headline: "Keep your site accurate without waiting on a developer.",
    body: [
      "Small business websites go stale fast. Prices shift, opening hours change, seasonal offers end, and before long customers are quoting details from a page you forgot to edit six months ago.",
      "Every mismatch creates friction. A buyer who expects one price and hears another loses trust immediately, and staff end up spending time correcting outdated information on calls and messages.",
      "VisualCNS lets you update copy, menus, services and announcements yourself from one place, or have Gaia draft the changes for you to review before publishing. You stay in control of what goes live.",
    ],
    highlights: [
      {
        title: "Edit copy and pricing quickly",
        body: "Update rates, descriptions and availability as soon as they change instead of waiting days for a freelancer.",
      },
      {
        title: "Draft before you publish",
        body: "Have Gaia prepare updated sections from your latest price list or announcement, then review every word before it goes live.",
      },
      {
        title: "Keep offers and hours current",
        body: "Remove expired promos and update holiday or weekend hours across your homepage and booking pages.",
      },
      {
        title: "One place to check everything",
        body: "Manage your site alongside your enquiries and marketing drafts so updates do not fall through the cracks.",
      },
    ],
    steps: [
      {
        title: "Note what changed",
        body: "Pull together the updated price list, new service, staff change or seasonal opening hours.",
      },
      {
        title: "Update the affected pages",
        body: "Edit directly or ask Gaia to rewrite the section cleanly, checking banners, service lists and contact details.",
      },
      {
        title: "Preview and publish",
        body: "Check the changes on desktop and mobile before pushing them live to customers.",
      },
    ],
    faqs: [
      {
        question: "Will Gaia change my live website automatically?",
        answer: "No. You review and approve edits before anything is published to your site.",
      },
      {
        question: "How often should I review my website?",
        answer: "A quick monthly check catches expired promos and outdated details, plus an immediate update whenever prices or hours change.",
      },
      {
        question: "What gets missed most often?",
        answer: "Pricing tables, holiday opening hours, removed services and old phone numbers or WhatsApp links in footers.",
      },
    ],
    outro: { ctaLabel: "Audit your public info", ctaHref: "/blog/what-a-proper-online-presence-score-shows-you" },
  },
  {
    slug: "google-maps-and-listings",
    name: "Google Maps and listings",
    description: "Keep your address, phone number, pin and opening hours consistent across search and maps.",
    headline: "Make sure people who look you up get the right details.",
    body: [
      "For most local businesses, Google Maps is checked before a website ever is. A wrong map pin, an old phone number or outdated holiday hours costs you real foot traffic and phone calls.",
      "Listings drift quietly over time. A business moves, changes numbers or adjusts closing hours on a Friday, updates one place and forgets the rest. Search engines treat conflicting details as a reliability issue too.",
      "VisualCNS helps you spot mismatches between your website and your public listings so you can fix wrong details quickly and keep your opening hours, location and contact information reliable.",
    ],
    highlights: [
      {
        title: "Catch conflicting details",
        body: "Compare what your website says against what customers see on Google Maps and public directories.",
      },
      {
        title: "Fix hours and map pins",
        body: "Spot outdated opening times, missing holiday hours and misplaced pins before customers make a wasted trip.",
      },
      {
        title: "Consistent contact info",
        body: "Keep your business name, street address and primary phone number identical everywhere people look you up.",
      },
      {
        title: "Stronger local credibility",
        body: "Complete, accurate listings make it easier for both customers and search engines to trust your business.",
      },
    ],
    steps: [
      {
        title: "Run a public listing check",
        body: "See what customers currently find when they search your business name across maps and the web.",
      },
      {
        title: "List every mismatch",
        body: "Flag wrong hours, old numbers, missing categories or descriptions that no longer match what you sell.",
      },
      {
        title: "Correct and align",
        body: "Update your website and map listing together so every source tells the same story.",
      },
    ],
    faqs: [
      {
        question: "Why does Google Maps matter if I already have a website?",
        answer: "Many buyers never click through to your site. They look at your hours, photos, reviews and directions straight on the map card.",
      },
      {
        question: "Do small differences in address or hours hurt rankings?",
        answer: "Conflicting details confuse both customers and search engines, which lowers trust and can cost you local clicks.",
      },
      {
        question: "What should I update before a public holiday?",
        answer: "Set special hours on Google Maps and post a brief note on your website so people know whether you are open.",
      },
    ],
    outro: { ctaLabel: "Check your listings", ctaHref: "/blog/what-a-proper-online-presence-score-shows-you" },
  },
  {
    slug: "ai-visibility",
    name: "AI visibility",
    description: "See what ChatGPT, Gemini and other AI tools say when people ask about your business.",
    headline: "Know how AI assistants describe you to buyers.",
    body: [
      "More customers are asking AI assistants who to call, where to go and which providers serve their area. Instead of scrolling ten blue links, they read a single shortlist and pick from the names mentioned.",
      "Those answers pull from whatever your website and public profiles actually say, which often leaves out important details like pricing, delivery times, specialties or coverage areas. If your site is vague, assistants either skip you or guess wrong.",
      "VisualCNS checks how your business shows up in AI answers and helps you fill the gaps with clear, specific information that search engines and assistants can actually quote.",
    ],
    highlights: [
      {
        title: "See how buyers find you in AI",
        body: "Check which competitors get recommended when people ask realistic questions about your category and area.",
      },
      {
        title: "Spot missing or wrong facts",
        body: "Find out if assistants have outdated hours, miss a key service or confuse what areas you cover.",
      },
      {
        title: "Publish clear, quotable answers",
        body: "Add plain, factual details about delivery windows, pricing ranges, booking rules and locations to your site.",
      },
      {
        title: "Monitor shifts over time",
        body: "Keep track of how your public clarity improves as you update pages and earn stronger reviews.",
      },
    ],
    steps: [
      {
        title: "Test real buyer questions",
        body: "Look at how AI tools answer the specific questions your customers ask before hiring or buying from you.",
      },
      {
        title: "Compare the sources cited",
        body: "See which pages and listings assistants pull facts from and what information is missing from yours.",
      },
      {
        title: "Close the gaps on your site",
        body: "Draft clear service, FAQ and location pages that state the exact facts buyers and assistants look for.",
      },
    ],
    faqs: [
      {
        question: "How do AI assistants decide which businesses to mention?",
        answer: "They pull from clear, consistent information across your website, listings and third-party reviews that directly answer the user's question.",
      },
      {
        question: "Is this different from regular SEO?",
        answer: "They overlap heavily. Clear pages, accurate listings and strong reviews help both Google Search and AI assistants understand your business.",
      },
      {
        question: "What is the quickest improvement to make?",
        answer: "Spell out your exact services, neighbourhoods covered, opening or delivery hours and how customers book or order.",
      },
    ],
    outro: { ctaLabel: "How buyers use AI to choose", ctaHref: "/blog/buyers-ask-ai-first" },
  },
  {
    slug: "local-search",
    name: "Local search",
    description: "Show up when nearby customers search for the exact services you offer.",
    headline: "Rank for what you sell and where you work.",
    body: [
      "Most people do not search for a broad category. They search for a specific service in a specific neighbourhood. If your site only describes what you do in vague terms, you miss buyers who are ready to book nearby.",
      "Broad, generic copy forces customers to call just to ask if you cover their area or handle their problem. Many will simply click back and call the next business whose page answers them directly.",
      "VisualCNS helps you build clear service pages covering what you do, the areas you serve, how pricing works and how to get in touch, so local searches turn into actual enquiries.",
    ],
    highlights: [
      {
        title: "Service-specific pages",
        body: "Give your main services their own clear sections or pages instead of burying everything in one bullet list.",
      },
      {
        title: "Neighbourhood clarity",
        body: "State the exact areas you serve, whether you come to customers or they visit you, and typical response times.",
      },
      {
        title: "Buyer-first wording",
        body: "Write pages using the plain terms customers actually search, not internal jargon.",
      },
      {
        title: "Built to convert calls and forms",
        body: "Pair every local service page with a straightforward way to request a quote, book or call.",
      },
    ],
    steps: [
      {
        title: "List your top services and areas",
        body: "Focus first on the jobs that bring the best enquiries and the locations where you can actually deliver.",
      },
      {
        title: "Draft plain, useful pages",
        body: "Use Gaia to turn your real job details, pricing approach and FAQs into structured page copy.",
      },
      {
        title: "Publish and link from your menu",
        body: "Make sure visitors and search engines can reach every service page easily from your homepage.",
      },
    ],
    faqs: [
      {
        question: "Should I create a separate page for every street?",
        answer: "No. Focus on the real areas and distinct services you actively serve with genuinely useful details for each.",
      },
      {
        question: "How long does local search take to pay off?",
        answer: "Well-written service pages paired with an accurate Google Maps listing often start improving enquiries within weeks, though competitive terms take longer.",
      },
      {
        question: "What makes a local service page effective?",
        answer: "Clear description of the service, areas covered, realistic pricing guidance, photos of your work and an obvious next step.",
      },
    ],
    outro: { ctaLabel: "Write better service pages", ctaHref: "/blog/your-website-is-your-first-impression" },
  },
  {
    slug: "customer-reviews",
    name: "Customer reviews",
    description: "Make it simple for happy customers to leave honest feedback.",
    headline: "Turn finished jobs into reviews people trust.",
    body: [
      "Reviews are usually the deciding factor between two similar businesses. When a new buyer compares options online, a steady stream of recent, honest reviews carries far more weight than anything you say about yourself.",
      "Most satisfied customers are happy to leave feedback, but they rarely think to do it unless you ask at the right moment with a direct link. Waiting weeks or sending a clunky message guarantees most people ignore it.",
      "VisualCNS helps you draft and send straightforward review requests after a visit or order, keeping the tone natural and making it easy for customers to share honest feedback.",
    ],
    highlights: [
      {
        title: "Short, natural requests",
        body: "Send a polite message that sounds like it came from you, not an automated survey bot.",
      },
      {
        title: "Direct review links",
        body: "Cut out extra searching so customers can tap once, write a couple of lines and get on with their day.",
      },
      {
        title: "Consistent rhythm",
        body: "Build a steady habit of recent reviews instead of having a single burst from two years ago.",
      },
      {
        title: "Feedback you can learn from",
        body: "Spot recurring praise worth highlighting on your website and small issues worth fixing early.",
      },
    ],
    steps: [
      {
        title: "Pick the right moment",
        body: "Ask shortly after the job is completed, the order is delivered or the visit ends while the experience is fresh.",
      },
      {
        title: "Send a simple message with your link",
        body: "Use a clear, friendly draft from Gaia that invites honest feedback without pressure.",
      },
      {
        title: "Follow up by replying",
        body: "Thank customers who take the time to review so future buyers see you pay attention.",
      },
    ],
    faqs: [
      {
        question: "Should I only ask my happiest customers?",
        answer: "Ask every customer who opted to hear from you for honest feedback. A realistic mix of genuine reviews looks far more trustworthy.",
      },
      {
        question: "Can I offer discounts in exchange for reviews?",
        answer: "No. Most review platforms prohibit incentivised reviews and can remove them or penalise your listing.",
      },
      {
        question: "How many reviews actually make a difference?",
        answer: "Recency and consistency matter as much as total count. A handful of genuine reviews each month beats a hundred old ones.",
      },
    ],
    outro: { ctaLabel: "Review request guide", ctaHref: "/blog/the-quiet-power-of-answering-every-review" },
  },
  {
    slug: "review-replies",
    name: "Review replies",
    description: "Answer positive and negative reviews promptly, in a calm, human tone.",
    headline: "Reply to every review without burning an hour a week.",
    body: [
      "People read your replies almost as closely as the reviews themselves. A thoughtful response to a complaint shows future customers how you handle problems, and a quick thank-you to a regular keeps the relationship warm.",
      "The hard part is tone, especially after a frustrating day. Defensive replies hurt more than the original complaint, and copy-pasted corporate responses sound hollow.",
      "Gaia drafts concise, grounded replies tailored to what the customer actually wrote. You review, adjust anything that needs a personal touch and post when you are happy with it.",
    ],
    highlights: [
      {
        title: "Tailored to each review",
        body: "Drafts reflect what the customer actually mentioned rather than repeating the same canned thank-you line.",
      },
      {
        title: "Calm handling of complaints",
        body: "Acknowledge the issue clearly, avoid arguments and offer a private way to sort it out without exposing booking details.",
      },
      {
        title: "Faster turnaround",
        body: "Clear a week of replies in a few minutes instead of letting reviews sit unanswered for months.",
      },
      {
        title: "Always in your control",
        body: "Read and tweak every draft before it is posted so it still sounds like your business.",
      },
    ],
    steps: [
      {
        title: "Read the review and verify the facts",
        body: "Check what happened on your end before drafting a response, especially for a complaint.",
      },
      {
        title: "Generate a grounded draft",
        body: "Ask Gaia for a short, respectful reply that fits the situation and your tone.",
      },
      {
        title: "Edit and post",
        body: "Adjust any specifics, double-check you have not shared private customer details, and publish.",
      },
    ],
    faqs: [
      {
        question: "Should I reply to five-star reviews too?",
        answer: "Yes. A brief, genuine thank-you shows you read customer feedback and encourages future buyers to engage.",
      },
      {
        question: "What should I avoid in a reply to a negative review?",
        answer: "Avoid blaming the customer, posting private order details or writing long defensive explanations.",
      },
      {
        question: "How quickly should I respond?",
        answer: "Within a day or two for complaints, and within a week for positive reviews is a realistic, reliable standard.",
      },
    ],
    outro: { ctaLabel: "How to reply to reviews", ctaHref: "/blog/the-quiet-power-of-answering-every-review" },
  },
  {
    slug: "social-media-posts",
    name: "Social media posts",
    description: "Turn everyday work photos and updates into consistent posts across your channels.",
    headline: "Stay visible online without living on your phone.",
    body: [
      "Consistency matters more than going viral, but staring at a blank caption box every other day is how accounts go quiet for months. Most businesses already have plenty of material sitting in their camera roll.",
      "You do not need staged shoots or daily trends. Showing real work, answering common customer questions and sharing practical updates does far more to earn trust than chasing likes.",
      "Drop in a photo or a quick note about what you worked on, and Gaia turns it into draft captions and post ideas you can approve and schedule in minutes instead of losing an afternoon to content planning.",
    ],
    highlights: [
      {
        title: "Captions from rough notes",
        body: "Turn a quick sentence and a photo into clear, readable captions without overthinking the wording.",
      },
      {
        title: "Multiple angles from one job",
        body: "Get a few distinct post ideas out of a single project, restock or customer question.",
      },
      {
        title: "Plainspoken brand voice",
        body: "Avoid awkward hashtag stuffing and cliché marketing lines so your posts sound like a real business.",
      },
      {
        title: "Review before anything goes out",
        body: "Keep full control over which photos get used, customer permissions and when posts go live.",
      },
    ],
    steps: [
      {
        title: "Gather a few real photos",
        body: "Pull finished work, new stock, behind-the-scenes clips or updates straight from your phone.",
      },
      {
        title: "Draft your captions with Gaia",
        body: "Add one detail about what the photo shows and whether you have availability or a booking link.",
      },
      {
        title: "Approve and keep a steady rhythm",
        body: "Trim anything that does not sound like you, confirm permissions and line up your week.",
      },
    ],
    faqs: [
      {
        question: "How often do I actually need to post?",
        answer: "Two or three useful, consistent posts a week beats sporadic bursts followed by six weeks of silence.",
      },
      {
        question: "What kind of posts lead to real enquiries?",
        answer: "Finished work, clear pricing or availability updates, answers to frequent buyer questions and reminders of how to order.",
      },
      {
        question: "Can I edit the tone of Gaia's drafts?",
        answer: "Yes. Every draft is editable so you can shorten it, swap phrasing or keep it strictly matter-of-fact.",
      },
    ],
    outro: { ctaLabel: "Stop losing your week to social media", ctaHref: "/blog/stop-letting-social-media-steal-your-week" },
  },
  {
    slug: "online-stores",
    name: "Online stores",
    description: "Sell products directly from your site with mobile-friendly browsing and checkout.",
    headline: "Take orders without handling every sale by chat.",
    body: [
      "Selling through DMs works until volume picks up. Answering the same questions about sizes, prices, stock and delivery times over and over slows down fulfilment and loses impatient buyers.",
      "A clear storefront lets customers help themselves at midnight or while you are busy fulfilling other orders. When photos, options and prices are laid out properly, fewer sales stall mid-conversation.",
      "VisualCNS eCommerce gives you a simple storefront where customers can browse photos, see clear prices and options, and place orders right from their phone, with everything landing cleanly in your dashboard.",
    ],
    highlights: [
      {
        title: "Clear product listings",
        body: "Show photos, prices, what is included, variants and order cutoffs without burying details in captions.",
      },
      {
        title: "Phone-friendly checkout",
        body: "Give buyers a smooth way to pick items and place an order from the phone they are already holding.",
      },
      {
        title: "Orders in one dashboard",
        body: "Stop hunting through WhatsApp chats and screenshots to figure out who ordered what and when it is due.",
      },
      {
        title: "Connected to your main site",
        body: "Run your store alongside your website and marketing tools instead of juggling disconnected apps.",
      },
    ],
    steps: [
      {
        title: "Add your core products",
        body: "Start with your best-sellers: clear photos, honest descriptions, prices and delivery or pickup options.",
      },
      {
        title: "Test the flow on your phone",
        body: "Walk through browsing and checkout yourself to make sure every instruction and cutoff is obvious.",
      },
      {
        title: "Point buyers straight to the link",
        body: "Share your storefront link in your bio, Google Maps profile and replies so orders arrive structured.",
      },
    ],
    faqs: [
      {
        question: "Do I have to upload my entire catalogue on day one?",
        answer: "No. Launching with your top-selling items gets you taking orders quickly and lets you expand as you go.",
      },
      {
        question: "Can customers still message me for custom orders?",
        answer: "Yes. Standard products can go straight through checkout while custom enquiries land in your inbox.",
      },
      {
        question: "What causes buyers to abandon an online order?",
        answer: "Unclear pricing, missing delivery or pickup times and slow, clunky mobile pages are the biggest culprits.",
      },
    ],
    outro: { ctaLabel: "Check your storefront", ctaHref: "/blog/what-a-proper-online-presence-score-shows-you" },
  },
  {
    slug: "customer-follow-up",
    name: "Customer follow-up",
    description: "Keep enquiries, quotes and follow-ups in one place so leads do not slip through.",
    headline: "Never lose a good enquiry to a busy week.",
    body: [
      "Most lost sales are not lost on price. They are lost because a message came in while you were busy, you meant to reply later and three days went by.",
      "By the time you circle back, the buyer has usually already booked someone else who replied faster. Tracking quotes across texts, emails, DMs and sticky notes makes follow-up unreliable.",
      "VisualCNS keeps every website enquiry and lead together in one inbox. Gaia can draft quick holding replies or follow-ups so customers hear back quickly and you stay on top of open quotes.",
    ],
    highlights: [
      {
        title: "One shared inbox",
        body: "See incoming enquiries from your website forms and leads together instead of checking four different apps.",
      },
      {
        title: "Fast holding replies",
        body: "Acknowledge a new request quickly, ask for the details you need to quote and set a clear time to follow up.",
      },
      {
        title: "Simple quote follow-ups",
        body: "Nudge open enquiries politely without sounding pushy or forgetting who is still waiting on an answer.",
      },
      {
        title: "Clear visibility on open work",
        body: "Know which enquiries are new, which are waiting on the customer and which need your next move.",
      },
    ],
    steps: [
      {
        title: "Route enquiries into one place",
        body: "Connect your website forms so every new request lands directly inside VisualCNS.",
      },
      {
        title: "Reply with the next step",
        body: "Draft a short reply requesting any missing details or confirming when you will send the quote.",
      },
      {
        title: "Follow up on open quotes",
        body: "Check pending enquiries regularly and send a brief reminder before leads go cold.",
      },
    ],
    faqs: [
      {
        question: "How fast should I reply to a new enquiry?",
        answer: "Even a brief reply within the hour letting them know you saw it and when to expect a quote puts you ahead of most competitors.",
      },
      {
        question: "How many follow-ups is reasonable?",
        answer: "One or two polite check-ins after sending a quote is helpful without being annoying.",
      },
      {
        question: "Does Gaia message customers without my approval?",
        answer: "No. You review every drafted reply before sending it.",
      },
    ],
    outro: { ctaLabel: "Why fast follow-up wins", ctaHref: "/blog/reach-your-leads-first" },
  },
  {
    slug: "local-advertising",
    name: "Local advertising",
    description: "Promote specific offers to nearby buyers and track which campaigns bring enquiries.",
    headline: "Run local ads tied to real bookings, not just clicks.",
    body: [
      "Boosting random posts rarely pays for itself. Local ads work when you promote a clear offer to people close enough to buy, send them to a page that makes booking easy and measure what actually came in.",
      "Without a focused landing page and clear tracking, it is impossible to tell whether your budget brought paying customers or just empty impressions from people outside your service area.",
      "VisualCNS helps you plan campaigns, draft ad copy aimed at the right neighbourhood and keep track of the enquiries and bookings each ad generates so you know what is worth spending on.",
    ],
    highlights: [
      {
        title: "Offer-led campaign copy",
        body: "Write ads that state the service, area, availability or offer plainly instead of vague brand slogans.",
      },
      {
        title: "Built for local targeting",
        body: "Focus spend on people who can actually visit your shop, order delivery or hire you in your service area.",
      },
      {
        title: "Direct landing pages",
        body: "Send ad clicks to the relevant service, store or booking page rather than dropping buyers on a generic feed.",
      },
      {
        title: "Results tied to enquiries",
        body: "Judge campaigns by messages, quotes and bookings received instead of likes and reach alone.",
      },
    ],
    steps: [
      {
        title: "Pick one concrete offer",
        body: "Choose a specific service, open slot or seasonal bundle with a clear call to action.",
      },
      {
        title: "Draft the ad and destination page",
        body: "Match the wording of the ad to the page people land on so the offer is immediately clear.",
      },
      {
        title: "Track real enquiries and adjust",
        body: "Count confirmed leads and bookings, drop ads that do not convert and put more budget behind the ones that do.",
      },
    ],
    faqs: [
      {
        question: "Should I run ads before my website and listings are ready?",
        answer: "Fix the basics first. Sending paid traffic to outdated hours, slow pages or unclear pricing wastes ad spend.",
      },
      {
        question: "How much should a small business start with?",
        answer: "Start with a modest test budget on one clear offer and one local area until you see real enquiries coming through.",
      },
      {
        question: "What is the best metric to watch?",
        answer: "Track cost per real enquiry or confirmed booking, not impressions or post likes.",
      },
    ],
    outro: { ctaLabel: "Get more from your ad spend", ctaHref: "/blog/media-buying-strategies-to-maximise-advertising-roi" },
  },
]

export function getSolutions(): Solution[] {
  return solutions
}

export function getSolutionBySlug(slug: string): Solution | undefined {
  return solutions.find((solution) => solution.slug === slug)
}
