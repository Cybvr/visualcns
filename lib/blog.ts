// A section of an original, VisualCNS-authored blog post. Curated posts omit
// `body` and link out to the source; our own pieces carry the full text here.
export interface BlogSection {
  heading?: string
  paragraphs: string[]
  // Bullet points shown after the paragraphs.
  list?: string[]
  // Numbers the list instead of bulleting it.
  ordered?: boolean
}

// The full set of blog categories, in the order the blog page shows them.
export const BLOG_CATEGORIES = ["Guides", "Tools", "AI", "Company", "Insights", "Partnerships", "Product", "Research", "Technology"] as const
export type BlogCategory = (typeof BLOG_CATEGORIES)[number]

export interface BlogPost {
  slug: string
  title: string
  excerpt: string
  categories: BlogCategory[]
  source: string
  author: string
  date: string
  // When the post goes live, as an ISO time with offset. Until then it is left
  // out of every list and its page returns a 404. Posts without it are live.
  publishAt?: string
  updated?: string
  reference?: { name: string; href: string }
  readTime?: string
  url: string
  image?: string
  imageAlt?: string
  imageCredit?: string
  imagePosition?: string
  // When present, the detail page renders this in full instead of linking out.
  body?: BlogSection[]
}

export const blogPosts: BlogPost[] = [
  {
    slug: "getting-customers-shouldnt-be-a-full-time-job",
    title: "Getting Customers Shouldn't Be a Full-Time Job",
    excerpt: "You already have a business to run. Here's how AI can help small businesses get found, reach new customers and share what they know.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 26, 2026",
    readTime: "5 min read",
    url: "/blog/getting-customers-shouldnt-be-a-full-time-job",
    image: "/blog/getting-customers-shouldnt-be-a-full-time-job-cover.webp",
    imageAlt: "Getting customers shouldn't be a full-time job",
    body: [
      {
        paragraphs: [
          "Running a small business is difficult enough without having to become a marketing expert.",
          "You've got customers to look after, invoices to chase, suppliers to manage and a business to run. Somewhere between all of that, you're also supposed to update your website, write articles, post on social media, run advertisements and find new customers.",
          "And now you're being told you need to understand AI.",
          "The problem isn't that small businesses don't want to do more marketing. It's that marketing has become another job entirely.",
        ],
      },
      {
        heading: "Being good at what you do is no longer enough",
        paragraphs: [
          "There are thousands of excellent businesses that remain relatively unknown outside their existing customer base.",
          "An independent furniture maker might produce exceptional work. A local engineering firm might have decades of experience. A small recruitment agency might consistently outperform its larger competitors.",
          "But none of that guarantees a steady flow of new customers.",
          "The internet was supposed to level the playing field. In many ways, it did. But it also created an environment where businesses are competing for attention across an increasing number of channels.",
          "Larger companies employ people specifically to manage this. Smaller businesses are expected to achieve similar things with considerably less time, money and expertise.",
          "The quality of your work and the visibility of your business have become two very different things.",
        ],
      },
      {
        heading: "The way people find businesses is changing",
        paragraphs: [
          "Think about the last time you needed to find a product or service you knew very little about.",
          "You probably didn't start with a particular company in mind. You started with a problem.",
          "Perhaps you needed someone to renovate your kitchen, help with your accounts or organise an event.",
          "Increasingly, people are taking these questions to AI assistants. They can describe their circumstances, explain their budget and ask for recommendations in a single conversation.",
          "For small businesses, this creates an interesting opportunity.",
          "A specialist company with genuine expertise could be recommended alongside much larger competitors because it offers something particularly relevant to the customer's needs.",
          "But that depends on whether enough information about the business is available, whether its expertise is understood and whether its reputation can be established.",
          "Having a website is part of that equation. So are customer reviews, published work, industry recognition and the information available about your business elsewhere.",
          "The challenge is making sure the quality of your business is reflected in what people can discover about it.",
        ],
      },
      {
        heading: "Where is your next customer coming from?",
        paragraphs: [
          "Many small businesses grow through recommendations. A satisfied customer tells someone else, an existing relationship produces another opportunity, or a former client returns with a new project.",
          "It's a perfectly good way to grow a business, until those recommendations slow down.",
          "What makes this particularly difficult is that there may be hundreds of potential customers who would benefit from what you offer but have never heard of you.",
          "A packaging company might be an excellent supplier for emerging food brands. A commercial photographer might be particularly suited to independent hotels. A technology consultancy might have exactly the expertise a growing manufacturer needs.",
          "Neither side necessarily knows the other exists.",
          "Historically, identifying these opportunities required considerable research, specialist databases and dedicated salespeople.",
          "AI is beginning to make that work more accessible.",
          "Small businesses can increasingly explore new markets, identify relevant companies and understand who they should be speaking to without building an entire sales department.",
          "That creates the possibility of growing more deliberately, rather than depending entirely on opportunities arriving by chance.",
        ],
      },
      {
        heading: "You have more to say than you think",
        paragraphs: [
          "Spend an hour talking to someone who has run a business for ten years and you'll probably learn something interesting.",
          "They know which mistakes customers commonly make. They understand why certain products are better than others. They have opinions about their industry, stories about difficult projects and insights that come from years of experience.",
          "Much of that knowledge never leaves the business.",
          "Meanwhile, companies are spending money producing generic marketing content that says remarkably little.",
          "For small businesses, some of the most valuable marketing material already exists in everyday conversations with customers.",
          "The questions people ask before buying. The problems they encounter. The things they misunderstand. The reasons they eventually choose one company over another.",
          "Turning that knowledge into useful articles, advertisements and social media posts is an opportunity to reach people who might otherwise never encounter the business.",
          "AI can help make that process considerably easier, particularly for business owners who have plenty of expertise but little time to sit down and write.",
        ],
      },
      {
        heading: "A different kind of opportunity for small businesses",
        paragraphs: [
          "Much of the conversation around AI focuses on productivity, automation and reducing costs.",
          "For small businesses, perhaps the more interesting opportunity is access.",
          "Access to capabilities that were previously reserved for companies with dedicated marketing departments, sales teams, researchers and substantial budgets.",
          "The ability to understand a market, find potential customers, communicate effectively and make a business easier to discover.",
          "These aren't new business needs. What's changing is the cost and complexity of addressing them.",
          "This is the opportunity we're exploring at VisualCNS: how to make growing a business less dependent on having an extensive understanding of marketing or access to specialist teams.",
          "A small business owner shouldn't have to learn the vocabulary of an entire industry before they can benefit from what it offers.",
          "They should be able to focus on the business they want to build, the customers they want to serve and the work they do best.",
          "Getting customers will always require effort.",
          "But in 2027, it shouldn't require running a second business just to market the first one.",
        ],
      },
    ],
  },
  {
    slug: "what-is-gtm-engineering",
    title: "Your Sales Problem Is Really a Plumbing Problem",
    excerpt: "Most small businesses don't have a lead problem. Their leads are stuck between tools. Here's what GTM engineering means and how to fix the gaps.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 26, 2026",
    readTime: "2 min read",
    url: "/blog/what-is-gtm-engineering",
    image: "/blog/what-is-gtm-engineering-cover.webp",
    imageAlt: "Fix your sales plumbing",
    body: [
      {
        paragraphs: [
          "Most small businesses don't have a lead problem. They have a plumbing problem.",
          "The leads are there. They're just stuck in five places that don't talk to each other. Someone fills in your contact form, their details sit in a spreadsheet for three days, and by the time you reply they've bought from someone else.",
        ],
      },
      {
        heading: "What GTM engineering means",
        paragraphs: [
          "GTM stands for go-to-market: everything you do to find customers, reach them and win them. A GTM engineer builds the systems behind that work, so leads move on their own instead of waiting for someone to copy and paste them.",
        ],
        list: [
          "Finding the right businesses and people to contact, automatically",
          "Adding useful facts before anyone reaches out, like company size, the tools they use and whether they're hiring",
          "Sending each lead to the right person at the right time",
          "Cutting the steps your team repeats by hand every day",
        ],
      },
      {
        heading: "It's not about sending more emails",
        paragraphs: [
          "The goal isn't more messages. It's fewer, better ones, sent to people who actually need what you sell.",
          "The teams that do this well treat their sales and marketing like a product. They test, measure and fix what breaks.",
        ],
      },
      {
        heading: "What to do",
        paragraphs: [],
        list: [
          "List every place a lead can come from: your website, social pages, email, calls and referrals.",
          "Follow one lead from first contact to your reply. Count how many times someone copied it by hand.",
          "Put every lead in one list, so nothing waits in an inbox or a spreadsheet.",
          "Reply fast. The first business to get back to someone often wins the sale.",
          "Each month, check which steps still need a person, and hand off the rest.",
        ],
        ordered: true,
      },
      {
        paragraphs: [
          "If you spend more time copying details than talking to customers, start there.",
          "You don't need to hire a GTM engineer to get the benefits. VisualCNS finds leads that fit your business, keeps them in one list and drafts the first email for you. Start on VisualCNS.",
        ],
      },
    ],
  },
  {
    slug: "hubspot-notion-slack-same-idea",
    title: "HubSpot, Notion and Slack Just Copied the Same Idea",
    excerpt: "Four big software companies looked at how people actually work with AI and rebuilt their products around the same pattern. Chat alone was never enough.",
    categories: ["AI"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 26, 2026",
    readTime: "3 min read",
    url: "/blog/hubspot-notion-slack-same-idea",
    image: "/blog/hubspot-notion-slack-same-idea-cover.webp",
    imageAlt: "HubSpot, Notion and Slack Just Copied the Same Idea",
    body: [
      {
        paragraphs: [
          "Open the product docs for HubSpot, Clay, Notion and Slack right now and you will see the same move repeated four times. None of them stopped at a tiny chat box stuck in the bottom corner of the screen.",
          "They are rebuilding the way work gets created, saved and shared.",
        ],
      },
      {
        heading: "What four big tools are actually building",
        paragraphs: [],
        list: [
          "HubSpot Breeze puts chats, projects, memory and shareable artifacts right inside a CRM.",
          "Clay Sculptor lets teams build GTM campaigns, enrich data, set up workflows and run analysis through conversation.",
          "Notion Agent uses chat to create and edit real pages and databases, and kick off recurring work.",
          "Slackbot works across company context and can turn a conversation into a shared canvas.",
        ],
      },
      {
        heading: "The pattern underneath",
        paragraphs: [
          "Every one of those products separates the talk from the thing you keep. You ask, push back and refine in a thread. When you are done, you have a page, a workflow, a canvas or an artifact that can live on its own.",
          "That is a big step past the old chatbot model, where you asked a question, got a block of text and had to copy it somewhere else to use it.",
        ],
      },
      {
        heading: "What to look for in your tools",
        paragraphs: [],
        list: [
          "Does chat create things you can save and send, or just give you text to paste?",
          "Can it remember your past work and context without you repeating yourself every morning?",
          "Can you group related chats into a project so nothing gets lost?",
          "Can a conversation start work that keeps running later?",
        ],
      },
      {
        paragraphs: [
          "Software used to be a pile of menus you had to click through in the right order. Increasingly, you just say what you need and review what it builds.",
          "That is the same direction we are taking with Gaia inside VisualCNS.",
        ],
      },
    ],
  },
  {
    slug: "hubspot-admitted-crms-are-too-hard",
    title: "HubSpot Just Admitted CRMs Are Too Hard to Use",
    excerpt: "A CRM is supposed to help you keep up with customers. Instead, most teams spend half their week clicking through tabs and updating fields.",
    categories: ["Technology"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 26, 2026",
    readTime: "3 min read",
    url: "/blog/hubspot-admitted-crms-are-too-hard",
    image: "/blog/hubspot-admitted-crms-are-too-hard-cover.webp",
    imageAlt: "HubSpot Just Admitted CRMs Are Too Hard to Use",
    body: [
      {
        paragraphs: [
          "For years, the pitch for a CRM was simple: put every contact, deal and note in one place. The catch was that someone had to keep feeding it.",
          "HubSpot's current docs for Breeze show where established CRMs are headed next. Inside the same product, they now list chats, projects, artifacts, memory, contextual help and full-screen conversational views.",
        ],
      },
      {
        heading: "Why that matters coming from HubSpot",
        paragraphs: [
          "New startups can experiment with chat-first layouts because they have nothing to lose. An established CRM with millions of records and habits does not rebuild its core experience for fun.",
          "When a company that size adds full-screen chat, projects and memory next to standard records, it is admitting something users have complained about for years. Tabs, filters and forms are a slow way to get work done.",
        ],
      },
      {
        heading: "Two parts most people miss",
        paragraphs: ["The most interesting pieces on HubSpot's list are memory and independently shareable artifacts."],
        list: [
          "Memory means you stop re-explaining who a client is, what you pitched last month or how your team writes.",
          "Shareable artifacts mean your messy back-and-forth stays private, while the finished brief, plan or update can be sent on its own.",
        ],
      },
      {
        heading: "What this means for smaller teams",
        paragraphs: [
          "You do not need an enterprise software budget to work this way. Small teams feel the tab-switching tax even harder because one person is usually doing sales, marketing and follow-up in the same afternoon.",
          "A good customer system should do more than store names. It should remember what happened, help you act on it and leave behind something clean you can actually share.",
          "Start on VisualCNS.",
        ],
      },
    ],
  },
  {
    slug: "most-ai-chats-die-when-you-close-the-tab",
    title: "Most AI Chats Die the Second You Close the Tab",
    excerpt: "Talking to an AI feels fast until Friday comes and you have to dig through 30 old threads to find the one draft that worked.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 26, 2026",
    readTime: "2 min read",
    url: "/blog/most-ai-chats-die-when-you-close-the-tab",
    image: "/blog/most-ai-chats-die-when-you-close-the-tab-cover.webp",
    imageAlt: "Most AI Chats Die the Second You Close the Tab",
    body: [
      {
        paragraphs: [
          "Almost everyone has had the same afternoon with an AI chat. You spend 20 minutes shaping a plan, an email or a campaign brief. Then you copy it into a doc, lose the formatting, close the tab and start from scratch next week.",
          "Chat is great for thinking out loud. It is terrible as a filing cabinet.",
        ],
      },
      {
        heading: "What big tools are fixing first",
        paragraphs: ["Look at what Notion Agent, Slackbot, Clay Sculptor and HubSpot Breeze all have in common. Every one of them treats the conversation as the starting point, not the final product."],
        list: [
          "In Notion Agent, chat edits real pages and databases and can start recurring work.",
          "In Slackbot, a conversation can turn into a shared canvas.",
          "In Clay Sculptor, chat builds campaigns, enriches data and configures workflows.",
          "In HubSpot Breeze, work lives in projects and becomes shareable artifacts.",
        ],
      },
      {
        heading: "How we built around this in VisualCNS",
        paragraphs: ["Inside VisualCNS, Gaia works directly on your account instead of handing you text to paste somewhere else."],
        list: [
          "Ask for a client invoice, a lead list or a week of social posts and it gets drafted inside the app.",
          "Hand repeated weekly jobs to Autopilot so they run on schedule instead of sitting in an old chat.",
          "Keep your drafts next to your customers, projects and brand kit so nothing gets orphaned.",
        ],
      },
      {
        paragraphs: [
          "If you have to copy and paste everything out of your AI tool to get real work done, the tool is only doing half the job.",
          "Try Gaia on VisualCNS.",
        ],
      },
    ],
  },
  {
    slug: "the-citation-mix",
    title: "The Citation Mix: Why \"Get More Backlinks\" Is the Wrong AEO Strategy",
    excerpt: "Every AI answer is assembled from somewhere. Before you optimize anything, you need to know which \"somewheres\" your industry's models actually trust and where your brand is invisible.",
    categories: ["AI"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 24, 2026",
    readTime: "4 min read",
    url: "/blog/the-citation-mix",
    image: "/blog/the-citation-mix-cover.webp",
    imageAlt: "The citation mix: three bars showing how the mix of brand, earned and social citations differs by industry",
    body: [
      {
        paragraphs: [
          "Most teams asking us at VisualCNS want the same thing: how do we show up more in AI answers than our competitors? Fair question. But it's the second question. The first one is: where is the AI getting its information about your category, and are you even in that room?",
          "We used AI research tools to review what's been published about where answer engines get their sources. The headline finding is counterintuitive to anyone trained on traditional SEO: the largest bucket of citations is not media coverage, not Reddit, not YouTube. It's company websites. Corporate sites, product pages, docs, and brand blogs account for the majority of citations globally.",
          "But the headline is not the strategy. The strategy is in the variance.",
        ],
      },
      {
        heading: "Three buckets, wildly different proportions",
        paragraphs: ["Every citation rolls up into one of three buckets:"],
        list: [
          "Brand includes a company's own web properties (not just yours; competitors and adjacent companies count too)",
          "Earned includes third-party editorial content, institutional sources, and press coverage",
          "Social includes Reddit, YouTube, and other user-generated platforms",
        ],
      },
      {
        paragraphs: [
          "Across the corpus, brand sites dominate in most industries. But the median hides extremes. Some heavily regulated industries, such as pharma and biotech, rely on earned media for well over half their citations. The reason is practical, not philosophical: when every claim needs legal and compliance review, owned content ships slowly, and AI fills the gap with external publishers. Meanwhile, software companies with fast-moving docs and changelogs sit at the opposite end, with earned media making up barely a tenth of their citations.",
          "The takeaway: your industry's content supply chain is the baseline. If you're a pharma brand benchmarking against a SaaS competitor's citation mix, you're measuring yourself against the wrong ruler.",
        ],
      },
      {
        heading: "Models are not interchangeable",
        paragraphs: [
          "The second layer of variance is the engine itself. Each major answer engine draws from a different universe of information, partly by search preference and partly by data access through licensing deals, partnerships, and crawl relationships. The practical result is that citation profiles differ sharply model to model.",
          "One model may lean heavily on company sites; another may cite third-party coverage far more. Social platforms can be a meaningful citation source on one engine and nearly invisible on another. You cannot cite what you cannot see, and every engine sees a different web. A single \"AEO strategy\" applied uniformly across models is a strategy optimized for none of them.",
        ],
      },
      {
        heading: "The real question: where's your gap?",
        paragraphs: [
          "Here's how we frame it for clients at VisualCNS. Industry medians tell you the shape of the room; your own numbers tell you where you're standing in it.",
          "A worked example: a brand in a high-earned-media industry sitting at 30% earned share has real ground to cover against a 55%+ median. That's an opportunity, but also a warning that competitors are being cited through channels you're absent from. The same 30% in a low-earned-media industry would mean you're already ahead of peers, and your marginal dollar probably belongs in owned content or social instead.",
          "The spread within a single industry is enormous. The gap between top-quartile and bottom-quartile companies on earned share can exceed 40 percentage points. That spread is your realistic upside. It tells you how much room actually exists to shift your mix.",
        ],
      },
      {
        heading: "What to do about it",
        paragraphs: [],
        list: [
          "Benchmark your citation mix against your industry, not against generic AEO advice.",
          "Break it down by model. The engine that matters most to your pipeline may have a completely different citation profile than the one making headlines.",
          "Invest where the gap is. If your industry runs on earned media and you're invisible there, that's your lever. If your peers win on owned docs, ship content.",
          "Remember the ceiling is yours to set. Industry norms are a starting line, not a finish line.",
        ],
        ordered: true,
      },
      {
        paragraphs: [
          "Want your own citation mix mapped against your industry and the models you care about? That's what we do at VisualCNS. Get in touch and we'll show you where you're being cited, where you're not, and where the gap is worth closing.",
        ],
      },
    ],
  },
  {
    slug: "connect-your-marketing-tools",
    title: "Close 10 Tabs and Run Your Marketing From One Dashboard",
    excerpt: "Your website numbers, social pages, ads and email all live in different places. Here's what you can connect to VisualCNS, and how.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 24, 2026",
    readTime: "2 min read",
    url: "/blog/connect-your-marketing-tools",
    image: "/blog/connect-your-marketing-tools-cover.webp",
    imageAlt: "Connect your marketing tools",
    body: [
      {
        paragraphs: [
          "Checking how your marketing is doing often means opening five tabs. Website visits are in one, ad results in another, and your posts, reviews and email each have their own.",
          "You can connect those accounts to VisualCNS and see them in one dashboard. Our new Integrations page lists all of them.",
        ],
      },
      {
        heading: "What you can connect",
        paragraphs: [],
        list: [
          "Google Analytics: see who visits your website and where they come from.",
          "Meta Ads: see what your Facebook and Instagram ads bring in.",
          "Instagram, Facebook, LinkedIn and X: post from one place and see how each account is doing.",
          "Google Business: manage your listing and reviews.",
          "Gmail: send email from your own address.",
          "Google Drive and Google Calendar: bring in files and see upcoming events.",
          "Slack and Microsoft Teams, on Enterprise plans: get a message when a visitor signs in with Pass.",
        ],
      },
      {
        heading: "How to connect one",
        paragraphs: [
          "Open Plugins in your dashboard, pick the tool and sign in to your account. You can disconnect it at any time. Slack and Teams are set up in Pass instead.",
        ],
      },
      {
        heading: "Missing a tool?",
        paragraphs: ["Tell us which one. There's a short form at the bottom of the Integrations page, at visualcns.com/integrations."],
      },
    ],
  },
  {
    slug: "buyers-ask-ai-first",
    title: "Does ChatGPT know what your business does?",
    excerpt: "Try three searches a customer might make. You’ll learn which details are easy to find, which are wrong and where to make a correction.",
    categories: ["Guides", "AI"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 22, 2026",
    updated: "December 30, 2026",
    readTime: "2 min read",
    url: "/blog/buyers-ask-ai-first",
    image: "/blog/buyers-ask-ai-first-cover.webp",
    imageAlt: "Buyers ask AI first",
    reference: { name: "OpenAI’s guide to ChatGPT search", href: "https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt" },
    body: [
      {
        heading: "Start with a real enquiry",
        paragraphs: [
          "A parent asks your bakery for 24 cupcakes, delivered to Lekki before school on Friday. They care about quantity, location and timing. Searching for your business by name won’t tell you whether they could have found you.",
          "Open a new chat with web search enabled. Leave out customer names, phone numbers and private order details. Try these questions separately."
        ],
        list: [
          "Which bakeries in Lekki deliver cupcakes for school events? Link to their delivery information.",
          "Where can I order 24 cupcakes for Friday morning in Lekki? Show me the order deadlines.",
          "Does [your bakery] deliver before 8 am on Fridays? Give me the page that says so."
        ]
      },
      {
        heading: "Check the evidence behind each answer",
        paragraphs: [
          "The first two questions test discovery. The last tests accuracy. Record the date, the question, whether your business appeared and the link that supported the answer. Open each link. Does it actually say what the answer claims?",
          "Suppose your bakery appears for cupcakes but the answer promises early delivery. Your website says the shop opens at 7 am. A customer could easily confuse opening time with the first delivery slot."
        ]
      },
      {
        heading: "Fix the source customers will read",
        paragraphs: [
          "If your own page is unclear, add the precise limit beside the order button. For example, “We open at 7 am for collection. Deliveries in Lekki start at 9 am. Order by Wednesday for Friday.” If a directory has the old hours, request a correction there too."
        ]
      },
      {
        heading: "Run the same check again",
        paragraphs: [
          "Repeat the questions after the public pages change. Save the new links alongside the old ones. Search results can vary with location and phrasing, and no change guarantees a recommendation. The useful test is whether a parent following the link can now tell if you can deliver on time."
        ]
      }
    ],
  },
  {
    slug: "video-is-not-enough",
    title: "Your Videos Aren’t Getting Found. Here’s Why",
    excerpt: "Your customers ask AI tools what to buy. A good YouTube video helps, but on its own it often isn't enough. Here's how to make sure AI tools find you.",
    categories: ["AI"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 22, 2026",
    readTime: "2 min read",
    url: "/blog/video-is-not-enough",
    image: "/blog/video-is-not-enough-cover.webp",
    imageAlt: "Video is not enough",
    body: [
      {
        paragraphs: [
          "More of your customers now ask AI tools what to buy, who to hire and how to get things done. Google shows AI answers at the top of the page, and tools like ChatGPT and Claude search the web before they answer.",
          "Video can help you show up. Google's AI answers often point to YouTube, and a small channel with a useful video can be picked without a big following. But many AI tools lean on written pages: reviews, buying guides and blog posts. If your answer lives only inside a video, those tools may never see it.",
        ],
      },
      {
        heading: "What we saw",
        paragraphs: ["On December 22, 2026, VisualCNS ran 30 small business buying questions through Claude's web search."],
        list: [
          "None of the 542 web results was a YouTube video.",
          "Every one of the 15 questions we also checked on YouTube had matching videos, 134 in all.",
          "47 of the 49 top videos for \"best\" questions had 2026 or 2027 in the title. Our \"best\" questions included the year too.",
          "33 of the 45 top videos for \"this vs that\" questions used \"vs\" in the title.",
          "26 of the 40 top how-to videos started with \"How to\", and 13 promised steps.",
        ],
      },
      {
        heading: "What to do",
        paragraphs: [],
        list: [
          "Put every video on a page. Post each video on your website with a short written summary and the answer in plain words.",
          "Answer real questions. Make one video and one page for each question customers ask before they buy.",
          "Use your customers' words in the title. \"Best X for Y\", \"X vs Y\" and \"How to X\" match how people search.",
          "Keep it fresh. Put the year in your \"best of\" lists and update them each year.",
          "Get others talking about you. Reviews and videos from creators and customers count as much as your own.",
          "Check where you show up. Each month, ask an AI tool your customers' top questions and see who it names.",
        ],
      },
      {
        paragraphs: [
          "Video gets you seen. A written page gets you found. Do both.",
          "VisualCNS helps you turn each video into a written post, find what your customers search for and keep a steady schedule. Start on VisualCNS.",
        ],
      },
    ],
  },
  {
    slug: "marketing-in-2027",
    title: "Marketing in 2027 Is Not What You Think",
    excerpt: "In 2027 your marketing has two audiences: people, and the AI tools that help them decide what to see.",
    categories: ["AI"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 22, 2026",
    readTime: "2 min read",
    url: "/blog/marketing-in-2027",
    image: "/blog/marketing-in-2027-cover.webp",
    imageAlt: "Marketing in 2027: people want a human touch, AI tools shape what people see",
    body: [
      {
        paragraphs: [
          "In 2027 your marketing has two audiences: people, who want a human touch, and the AI tools that help them decide what to see.",
        ],
      },
      {
        heading: "What the forecasts agree on",
        paragraphs: [],
        list: [
          "Human-made content returns. Forrester thinks half of brands will put it back at the top of their list, and 71% of marketers in Brandwatch's survey expect it to shape the year, more than any other trend.",
          "Showing up in AI answers matters more. Kantar found far more marketers raising spending here than cutting it.",
          "Proof beats big claims. Forrester expects unproven claims to cost two-thirds of B2B sellers some deals.",
          "Value for money counts. Rising prices are changing how people spend.",
          "Creators and small communities grow. Gartner sees half of influencer budgets going toward credibility and authentic content.",
          "Real-life events come back. Pinterest calls its 2027 forecast The Great Offline.",
        ],
      },
      {
        paragraphs: [
          "These are forecasts, and several come from companies that sell marketing services. Trust the points they share more than any single number.",
          "Be human, show proof, be worth the price and be easy to find. VisualCNS helps you post often in your own voice and get found on Google.",
          "Get ready for 2027. Start on VisualCNS.",
        ],
      },
    ],
  },
  {
    slug: "stop-switching-apps-ask-gaia",
    title: "Stop Switching Apps. Here’s What Changes",
    excerpt: "Most small business owners don't need more apps. They need more hands. Gaia is the helper inside VisualCNS that does the work for you.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/stop-switching-apps-ask-gaia",
    image: "/blog/stop-switching-apps-ask-ngai.webp",
    imageAlt: "Gaia drafting an invoice in chat",
    body: [
      {
        paragraphs: [
          "Harvard Business Review found the average worker switches between apps about 1,200 times a day. That adds up to close to four hours a week spent finding your place again.",
          "For a small business owner it is worse. Leads live in one tool. Invoices live in another. Posts live in a third. Every switch costs a little focus.",
        ],
      },
      {
        heading: "One place to ask",
        paragraphs: ["Gaia is the helper built into VisualCNS. You ask in plain words and it does the work inside your account."],
        list: [
          "Draft an invoice for a client",
          "Find leads that fit your business",
          "Write this week's social posts",
          "Sum up how your projects are going",
        ],
      },
      {
        paragraphs: ["No copy and paste between tools. You ask and it gets done. Meet Gaia on VisualCNS."],
      },
    ],
  },
  {
    slug: "hand-your-routine-work-to-autopilot",
    title: "Let Your Boring Work Get Done While You Sleep",
    excerpt: "The work that eats your week is the work you repeat every week. Autopilot hands it to Gaia and runs it on a schedule.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/hand-your-routine-work-to-autopilot",
    image: "/blog/hand-your-routine-work-to-autopilot.webp",
    imageAlt: "An Autopilot task that writes welcome notes every Monday",
    body: [
      {
        paragraphs: [
          "Asana's Anatomy of Work research found people spend about 58% of their working day on work about work. Chasing updates. Repeating the same jobs. Very little of it moves the business forward.",
          "Most of that work is the same every week. Which means it can be handed off.",
        ],
      },
      {
        heading: "How Autopilot works",
        paragraphs: ["Each Autopilot task has three parts."],
        list: [
          "What to do: the job in plain words",
          "Content: the customers or leads or products it works on",
          "When: the day and time it runs",
        ],
      },
      {
        paragraphs: [
          "Pick a ready made task like welcome notes or a weekly summary or write your own. Gaia does the work on schedule and every run shows what it did. It drafts and suggests. You stay in charge of what gets sent.",
          "Your routine work done on time. Now on VisualCNS.",
        ],
      },
    ],
  },
  {
    slug: "reach-your-leads-first",
    title: "What to say when you can’t send a quote yet",
    excerpt: "You’re on a job when a new enquiry comes in. A useful first reply buys you time and gives the customer a clear next step.",
    categories: ["Guides", "Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    updated: "December 30, 2026",
    readTime: "2 min read",
    url: "/blog/reach-your-leads-first",
    image: "/blog/reach-your-leads-first.webp",
    imageAlt: "A list of leads with scores",
    body: [
      {
        heading: "Acknowledge the actual request",
        paragraphs: [
          "“Hi Tobi, thanks for asking about painting the two bedrooms. I’m on site until 3 pm. Could you send the room sizes and tell me whether the ceilings need painting? I’ll confirm the next step by 5 pm today.”"
        ]
      },
      {
        heading: "Write down the promise",
        paragraphs: [
          "Record the customer, the missing detail, who owes the next reply and the promised time. Set a reminder before the deadline. If a colleague takes over, send them the original question along with your promise."
        ]
      },
      {
        heading: "If you still need more time",
        paragraphs: [
          "“I’ve checked the room sizes. I need to see the water damage before I can price the ceiling. Would a short visit tomorrow morning work?”",
          "At closing time, check every enquiry that still has a promised reply. Separate those waiting on you from those waiting on the customer."
        ]
      }
    ],
  },
  {
    slug: "find-local-customers",
    title: "Your Next Customers Are Just Down the Road",
    excerpt: "If your customers are shops, clinics or restaurants, VisualCNS now finds them for you, with their phone number and rating.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/find-local-customers",
    image: "/blog/find-local-customers.webp",
    imageAlt: "A list of local dental clinics with phone numbers and ratings",
    body: [
      {
        paragraphs: [
          "BrightLocal's 2023 survey found that 98% of people read online reviews before picking a local business. Reviews tell you who is busy, who is struggling and who might need help.",
          "Finding those businesses used to mean hours on a map, copying names and numbers into a sheet.",
        ],
      },
      {
        heading: "Local businesses in your lead list",
        paragraphs: ["When your customers are local, VisualCNS now finds them for you and adds them to your list."],
        list: [
          "Search by type and place, like dental clinics in Lagos",
          "See each business's phone number, address and website",
          "See its rating and number of reviews",
          "Call straight from the list",
        ],
      },
      {
        paragraphs: ["Find the businesses near you that need what you sell. Find local customers on VisualCNS."],
      },
    ],
  },
  {
    slug: "find-the-right-email",
    title: "Stop Emailing info@. Do This Instead",
    excerpt: "VisualCNS now finds the work email of the person who decides, using Data Legion, a top-ranked email finder on Firecrawl.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/find-the-right-email",
    image: "/blog/find-the-right-email.webp",
    imageAlt: "A list of decision makers with their work emails and how sure each one is",
    body: [
      {
        paragraphs: [
          "You found a business that fits. You know who runs it. Then you hit the wall: you can't find their email, so you write to info@ and hope someone passes it on.",
          "Most of the time, nobody does.",
        ],
      },
      {
        heading: "The right inbox, first try",
        paragraphs: ["VisualCNS now looks up the work email of each decision maker with Data Legion, which Firecrawl ranked first among more than 40 providers in early December 2026."],
        list: [
          "Get the founder's or owner's own email, not a general inbox",
          "See how sure we are about each address",
          "Fall back to the company's website when no personal email exists",
        ],
      },
      {
        paragraphs: ["Write to the person who decides. Find emails on VisualCNS."],
      },
    ],
  },
  {
    slug: "see-your-competitors-ads",
    title: "See Your Competitors’ Ads (Legally)",
    excerpt: "VisualCNS now shows the Facebook and Instagram ads your competitors are running, then writes yours to say something different.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/see-your-competitors-ads",
    image: "/blog/see-your-competitors-ads.webp",
    imageAlt: "Ads three competitors are running on Facebook and Instagram",
    body: [
      {
        paragraphs: [
          "Every ad a competitor keeps running is one that works well enough to pay for. That is free research, if you can see it.",
          "Most owners never look. Or they look once, copy the idea and end up sounding the same.",
        ],
      },
      {
        heading: "Their ads, next to your plan",
        paragraphs: ["When VisualCNS finds your competitors, it now checks the ads they run on Facebook and Instagram."],
        list: [
          "See what your top three competitors are saying right now",
          "Open each ad to see it as their customers do",
          "Get ads written for you that say what theirs don't",
        ],
      },
      {
        paragraphs: ["Stand out instead of blending in. See competitor ads on VisualCNS."],
      },
    ],
  },
  {
    slug: "get-found-on-google",
    title: "Why Your Competitor Gets 27% of the Clicks",
    excerpt: "VisualCNS now shows how strong your website is in Google next to your competitors, and the searches that bring them customers.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/get-found-on-google",
    image: "/blog/get-found-on-google.webp",
    imageAlt: "Your website's Google strength next to two competitors, and the searches they get found for",
    body: [
      {
        paragraphs: [
          "Backlinko studied millions of Google searches and found the first result gets about 27% of all clicks. Few people scroll past the first few.",
          "If a competitor shows up first for what your customers search, they get the visit. You never hear about it.",
        ],
      },
      {
        heading: "See where you stand",
        paragraphs: ["When VisualCNS finds your competitors, it now checks how they do on Google."],
        list: [
          "A score out of 100 for how strong your website is in Google, next to each competitor's",
          "The Google searches that bring your top competitors visitors",
          "Posts and ads written around those searches",
        ],
      },
      {
        paragraphs: ["Know what your customers search for. Google insights on VisualCNS."],
      },
    ],
  },
  {
    slug: "email-outreach-still-works",
    title: "The $36 Email Habit Nobody Talks About",
    excerpt: "Nobody buys from a business they've never heard from. Outreach in VisualCNS makes the first hello easy.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/email-outreach-still-works",
    image: "/blog/email-outreach-still-works.webp",
    imageAlt: "An intro email drafted by Gaia",
    body: [
      {
        paragraphs: [
          "Litmus research puts the return on email at about $36 for every $1 spent. It is still one of the cheapest ways to start a conversation with a new customer.",
          "The hard part is not sending. It is starting. A blank page stops most people before the first line.",
        ],
      },
      {
        heading: "Outreach where your leads live",
        list: [
          "Write intro emails from the same place you found the lead",
          "Let Gaia draft the first one in your voice",
          "See who you have contacted and who you have not",
        ],
        paragraphs: [],
      },
      {
        paragraphs: ["Say hello first. Outreach on VisualCNS."],
      },
    ],
  },
  {
    slug: "answer-customers-faster",
    title: "You’re Losing Sales in Your Inbox (Here’s the Fix)",
    excerpt: "A slow reply loses more sales than a high price. The VisualCNS inbox helps you answer faster.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/answer-customers-faster",
    image: "/blog/answer-customers-faster.webp",
    imageAlt: "A customer email next to their last order",
    body: [
      {
        paragraphs: [
          "McKinsey found in 2012 that the average office worker spends about 28% of the workweek on email. Yet customers still wait days for an answer.",
          "The problem is not effort. It is context. You read an email then go looking for the order or the invoice or the last conversation before you can reply.",
        ],
      },
      {
        heading: "Everything next to the message",
        paragraphs: [
          "The VisualCNS inbox puts your customer emails in one place next to everything you know about that customer. Read it and answer it and move on.",
        ],
      },
      {
        paragraphs: ["Reply faster. Inbox on VisualCNS."],
      },
    ],
  },
  {
    slug: "show-up-every-week",
    title: "Posting Once a Month? Watch This First",
    excerpt: "Posting once a month is the same as not posting at all. Plan your posts and ads in one place.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/show-up-every-week",
    image: "/blog/show-up-every-week.webp",
    imageAlt: "A week of social posts on a calendar",
    body: [
      {
        paragraphs: [
          "Every business owner has a folder of post ideas that never went out. The idea was good. The week got busy.",
          "Being seen comes from showing up often. Not from one perfect post.",
        ],
      },
      {
        heading: "Posts and ads together",
        list: [
          "Plan your social posts for the week ahead",
          "Write your ads next to your posts",
          "Let Gaia draft them so you only need to check and post",
        ],
        paragraphs: [],
      },
      {
        paragraphs: ["Stay seen. Posts and ads on VisualCNS."],
      },
    ],
  },
  {
    slug: "look-like-yourself-everywhere",
    title: "The 23% Revenue Boost Hiding in Your Logo",
    excerpt: "People trust what looks the same every time they see it. The brand kit keeps your business looking like you.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/look-like-yourself-everywhere",
    image: "/blog/look-like-yourself-everywhere.webp",
    imageAlt: "A brand kit with logo colours and fonts",
    body: [
      {
        paragraphs: [
          "In a 2016 survey by Demand Metric and Lucidpress (now Marq), companies with inconsistent branding estimated that fixing it would bring in 23% more revenue on average. People trust what they recognise.",
          "Most small brands are not inconsistent on purpose. The logo is in one folder. The colours are in someone's head. The fonts change with whoever made the last flyer.",
        ],
      },
      {
        heading: "Your brand kit",
        paragraphs: [
          "Keep your logo and colours and fonts together in VisualCNS. Everything you make in the app uses them so your posts and pages and emails all look like you.",
        ],
      },
      {
        paragraphs: ["Look like yourself everywhere. Brand kit on VisualCNS."],
      },
    ],
  },
  {
    slug: "own-your-online-store",
    title: "Stop Handing Marketplaces $150 of Every $1,000",
    excerpt: "If you only sell on someone else's platform you're building their business. Your own storefront keeps your customers yours.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    readTime: "2 min read",
    url: "/blog/own-your-online-store",
    image: "/blog/own-your-online-store.webp",
    imageAlt: "A product card with a new order",
    body: [
      {
        paragraphs: [
          "Amazon charges a referral fee of 15% in most categories. Sell $1,000 and $150 can be gone before you see a penny. Other marketplaces have their own fees on top.",
          "The bigger cost is the customer. On a marketplace they belong to the platform. You can't email them. You can't welcome them back.",
        ],
      },
      {
        heading: "Your own storefront",
        list: [
          "Add your products with photos and prices",
          "Take orders and get paid",
          "Keep your customers and your sales in one place",
        ],
        paragraphs: [],
      },
      {
        paragraphs: ["Own your shop. Storefront on VisualCNS."],
      },
    ],
  },
  {
    slug: "get-paid-on-time",
    title: "Three messages for following up an unpaid invoice",
    excerpt: "Before sending a reminder, check your payment records, the agreed due date and who handles the invoice. Then choose the message that fits.",
    categories: ["Guides", "Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    updated: "December 30, 2026",
    readTime: "2 min read",
    url: "/blog/get-paid-on-time",
    image: "/blog/get-paid-on-time.webp",
    imageAlt: "A paid invoice next to an overdue one",
    body: [
      {
        heading: "When you send the invoice",
        paragraphs: [
          "“Hi Ada, I’ve attached invoice [number] for [work]. The balance is [amount], due [date]. Could you confirm it has reached the person who handles payments?”"
        ]
      },
      {
        heading: "After the due date",
        paragraphs: [
          "“Hi Ada, I’m following up on invoice [number], due [date]. Our records still show [amount] outstanding. Could you confirm the expected payment date or let me know if anything needs correcting?”"
        ]
      },
      {
        heading: "When a promised payment hasn’t arrived",
        paragraphs: [
          "“Hi Ada, we expected payment on [date] and haven’t matched it to the invoice yet. If it’s been sent, could you share the payment reference? Otherwise, please let me know the revised date.”",
          "Keep the replies in one thread. Record the next agreed date and stop reminders as soon as you confirm payment."
        ]
      }
    ],
  },
  {
    slug: "your-website-is-your-first-impression",
    title: "What to put on a local service page",
    excerpt: "A customer with a leaking AC wants to know if you cover their street, what a visit costs and when you can come. Put those answers where they can see them on a phone.",
    categories: ["Guides", "Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "December 16, 2026",
    updated: "December 30, 2026",
    readTime: "2 min read",
    url: "/blog/your-website-is-your-first-impression",
    image: "/blog/your-website-is-your-first-impression.webp",
    imageAlt: "A small business website on its own domain",
    body: [
      {
        heading: "Write the opening in three lines",
        paragraphs: [
          "Try this example for a fictional repair business. Replace the details with your own coverage and terms."
        ],
        list: [
          "We repair leaking split AC units in Yaba and Surulere.",
          "A call-out costs ₦10,000 and includes diagnosis. We quote for parts and labour before starting repairs.",
          "Send your neighbourhood and a photo of the unit on WhatsApp. We’ll confirm the next available visit."
        ]
      },
      {
        heading: "Show what the job involves",
        paragraphs: [
          "Add a photo of a real job you have permission to share. Caption it with the problem, what you did and the result. “Water was dripping onto the shop counter. We cleared the blocked drain and tested the unit before reopening.”",
          "If your prices vary, explain what changes the quote. A customer can decide whether to call when they know what the visit covers and which costs need approval."
        ]
      },
      {
        heading: "Give customers a useful first message",
        paragraphs: [
          "Label the button “Ask for a repair visit”. Try a prefilled message such as “I’m in [area]. My [unit type] is [problem]. Do you have a slot on [day]?” Ask for the exact address privately when arranging the appointment."
        ]
      },
      {
        heading: "Test it with someone outside the business",
        paragraphs: [
          "Send the page to a friend on their phone. Ask them to find the service area, explain the initial charge and start a booking without sending it. If they pause, change the words or move the answer closer to the button."
        ]
      }
    ],
  },
  {
    slug: "why-most-businesses-still-look-invisible-online",
    title: "Why Most Businesses Still Look Invisible Online (And How to Fix It Fast)",
    excerpt:
      "Most businesses think they have an online presence because they have a website, an Instagram account, and a Google listing. Then they wonder why customers still can’t find them.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "November 21, 2026",
    readTime: "2 min read",
    url: "/blog/why-most-businesses-still-look-invisible-online",
    image: "/blog/why-most-businesses-still-look-invisible-online.webp",
    imageAlt: "Gaia the capybara looking at a faded map pin through a magnifying glass",
    body: [
      {
        paragraphs: [
          "The problem is rarely that they have zero presence. It’s that the presence they have is incomplete, inconsistent, or quietly broken.",
          "Missing opening hours. An outdated phone number. A Google Business Profile that hasn’t been touched in months. Social accounts that post once every three weeks. A website that loads slowly on mobile. These small gaps add up. When someone searches for what you offer, Google and AI tools look for clear, consistent signals. Incomplete ones get pushed down.",
          "The fix is not complicated, but it has to be systematic.",
        ],
      },
      {
        paragraphs: [
          "Start by checking the basics:",
        ],
        list: [
          "Is your Google Business Profile complete and accurate?",
          "Do your website, social profiles, and Google listing all show the same name, address, and phone number?",
          "Are you responding to reviews?",
          "Is your website fast and mobile-friendly?",
        ],
      },
      {
        paragraphs: [
          "Most businesses can surface the biggest issues in under ten minutes if they know where to look. The ones that treat this as ongoing maintenance, rather than a one-time task, stay visible. The ones that set it and forget it slowly disappear from search results and maps.",
          "Visibility is not about being everywhere. It’s about being clear, consistent, and present where customers actually look.",
        ],
      },
    ],
  },
  {
    slug: "the-quiet-power-of-answering-every-review",
    title: "How to ask for Google reviews and reply to a bad one",
    excerpt: "A plumber finishes a repair. A salon client leaves after a long wait. Here’s what to send in each situation, with wording you can adapt.",
    categories: ["Guides", "Insights"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "November 21, 2026",
    updated: "December 30, 2026",
    readTime: "2 min read",
    url: "/blog/the-quiet-power-of-answering-every-review",
    image: "/blog/the-quiet-power-of-answering-every-review.webp",
    imageAlt: "A five-star review bubble with a green reply tick",
    reference: { name: "Google’s guidance on requesting and replying to reviews", href: "https://support.google.com/business/answer/3474122?hl=en" },
    body: [
      {
        heading: "Make the request part of the job",
        paragraphs: [
          "Choose a consistent moment, such as sending the receipt after a completed visit. Ask customers for honest feedback regardless of how you think the visit went. Keep it optional, skip rewards and use a channel the customer agreed to.",
          "Get the review link from your Google Business Profile and test it on a phone. Replace the brackets before you send this message.",
          "“Hi Sam, thanks for having us round to fix the kitchen tap. If you have a minute, would you share how the visit went? [review link] Thanks, Dara.”"
        ]
      },
      {
        heading: "Say something specific when things go well",
        paragraphs: [
          "If Sam mentions that the plumber cleaned up, try “Thanks, Sam. I’m glad we left the kitchen ready for you to use. I’ll pass that on to the team.” Leave out the customer’s address and any private details."
        ]
      },
      {
        heading: "When someone waited 40 minutes",
        paragraphs: [
          "Check what happened before replying. Acknowledge the experience in public and move any discussion of bookings or compensation to a private channel.",
          "“I’m sorry you waited 40 minutes after your appointment time. We should have let you know we were running late. Please call the salon and ask for Amaka so I can follow up personally.”"
        ]
      },
      {
        heading: "Close the loop",
        paragraphs: [
          "Give one person responsibility for the follow-up. If the same complaint appears again, change something customers can feel, such as calling the next appointment when the salon falls behind. Only promise a change you can deliver."
        ]
      }
    ],
  },
  {
    slug: "your-google-business-profile-is-working-for-or-against-you",
    title: "Your Google Business Profile Is Either Working For You or Against You",
    excerpt:
      "Your Google Business Profile is not a listing. It is the front door of your business online.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "November 21, 2026",
    readTime: "2 min read",
    url: "/blog/your-google-business-profile-is-working-for-or-against-you",
    image: "/blog/your-google-business-profile-is-working-for-or-against-you.webp",
    imageAlt: "A small shopfront with an open door and a map pin above it",
    body: [
      {
        paragraphs: [
          "When someone searches for a product or service near them, Google decides which businesses to show based on relevance, distance, and prominence. Your profile is the main source of those signals. An incomplete or neglected profile quietly works against you.",
          "The highest-impact items are still the basics:",
        ],
        list: [
          "Correct primary category",
          "Accurate address and service area",
          "Up-to-date opening hours",
          "Recent photos",
          "A steady flow of reviews with replies",
        ],
      },
      {
        paragraphs: [
          "Many businesses set the profile up once and never return to it. Categories stay too broad. Hours go out of date. Photos become old. Reviews pile up unanswered. Each of these small failures reduces visibility.",
          "The businesses that treat the profile as a living asset (updating it, responding, adding posts, keeping information current) see the difference in map rankings and direct enquiries. The ones that ignore it slowly lose ground to competitors who simply stay consistent.",
          "If you have not looked at your Google Business Profile in the last 30 days, that is the first place to start.",
        ],
      },
    ],
  },
  {
    slug: "stop-letting-social-media-steal-your-week",
    title: "Turn one job into three useful posts",
    excerpt: "A tailor has one photo of a finished outfit and a week of orders to fill. Here are three ways to use that photo without repeating the same sales pitch.",
    categories: ["Guides", "Insights"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "November 21, 2026",
    updated: "December 30, 2026",
    readTime: "2 min read",
    url: "/blog/stop-letting-social-media-steal-your-week",
    image: "/blog/stop-letting-social-media-steal-your-week.webp",
    imageAlt: "Gaia the capybara relaxing with a cup of tea beside a desk calendar",
    body: [
      {
        heading: "Monday · Answer the question customers keep asking",
        paragraphs: [
          "“Can I bring my own fabric? Yes. Send a photo of the fabric and the style you want before buying more. We’ll help you work out how many yards you need.”"
        ]
      },
      {
        heading: "Wednesday · Show a detail",
        paragraphs: [
          "Crop the photo to the pocket stitching. Explain one decision. “We put the pocket inside the side seam so a phone won’t spoil the line of the dress.” Use photos you have permission to share."
        ]
      },
      {
        heading: "Friday · Make booking easy",
        paragraphs: [
          "“Have an event next month? Message us with your date and preferred style. We’ll check fitting times before you commit.”",
          "Keep a tally of fabric questions, fitting requests and paid bookings for each post. Next week, answer the question that led to the most useful conversations."
        ]
      }
    ],
  },
  {
    slug: "what-a-proper-online-presence-score-shows-you",
    title: "Free local visibility check",
    excerpt: "Can a new customer find you, understand the offer and get in touch? Check six things on your phone and get a list of fixes based on your answers.",
    categories: ["Tools", "Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "November 21, 2026",
    updated: "December 30, 2026",
    readTime: "Self-check",
    url: "/blog/what-a-proper-online-presence-score-shows-you",
    image: "/blog/what-a-proper-online-presence-score-shows-you.webp",
    imageAlt: "A score gauge with the needle pointing to green",
    body: [
      {
        heading: "How to use your results",
        paragraphs: [
          "Start with anything that stops a customer reaching you. A wrong phone number deserves attention before a missing photo. If someone else manages your website, send them the list and ask for the corrected links."
        ]
      },
      {
        heading: "Check again after the changes",
        paragraphs: [
          "Ask someone who has never bought from you to try the same steps. Have them tell you where they hesitated. A full score means you verified these six details. It doesn’t predict rankings, traffic or AI recommendations."
        ]
      }
    ],
  },
  {
    slug: "from-idea-to-live-website-without-a-designer",
    title: "From Idea to Live Website Without Hiring a Designer",
    excerpt:
      "A lot of good businesses stay invisible longer than they should because the website feels like a big, expensive project.",
    categories: ["Product"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "November 21, 2026",
    readTime: "2 min read",
    url: "/blog/from-idea-to-live-website-without-a-designer",
    image: "/blog/from-idea-to-live-website-without-a-designer.webp",
    imageAlt: "Gaia the capybara holding a laptop showing a simple web page",
    body: [
      {
        paragraphs: [
          "It does not have to be. The current generation of tools lets you describe what the business does in plain language and get a working site in return. You can then edit it the same way, by saying what you want changed instead of learning design software.",
          "This does not replace thoughtful design for complex brands. It does remove the barrier for businesses that simply need a clean, credible online home quickly. Pages, basic copy, contact details, and structure can be generated and refined without a long agency process.",
          "The practical advantage is speed. A founder can go from idea to a live, professional-looking site in hours rather than weeks. That matters when you need to start collecting enquiries, testing messaging, or simply looking established.",
          "The website is no longer the bottleneck it used to be. The only remaining question is whether you treat it as a living part of the business or as a one-time task you never revisit.",
        ],
      },
    ],
  },
  {
    slug: "a-brand-is-more-than-a-logo",
    title: "A brand is more than a logo",
    excerpt:
      "A logo helps people recognise a business. It does not explain what the business believes, how it behaves, or why someone should trust it. That work comes from a clear brand system.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "August 30, 2026",
    readTime: "5 min read",
    url: "/blog/a-brand-is-more-than-a-logo",
    image: "/services/brand-design.png",
    imageAlt: "Black woman sketching brand ideas at a desk",
    body: [
      {
        heading: "Start with the decision",
        paragraphs: [
          "A useful brand system begins with a choice. Who are you trying to reach, what do you want them to understand, and what should they feel confident doing next? Those questions give the visual work somewhere to go.",
          "Without that clarity, a brand can look polished and still feel interchangeable. The colours, type, images, and language need to point in the same direction.",
        ],
      },
      {
        heading: "Make it easy to use",
        paragraphs: [
          "The best brand guidelines are practical. They help a team make a landing page, write a social post, present a proposal, or brief a new designer without starting from zero each time.",
          "That means showing the system in real situations, not only collecting swatches and logo rules in a document nobody opens.",
        ],
      },
    ],
  },
  {
    slug: "good-product-design-removes-small-moments-of-doubt",
    title: "Good product design removes small moments of doubt",
    excerpt:
      "People notice product friction in small ways: a button that does not say what it does, a form that asks for too much, or a screen that leaves them wondering what happens next.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "August 28, 2026",
    readTime: "6 min read",
    url: "/blog/good-product-design-removes-small-moments-of-doubt",
    image: "/services/product-experience-design.png",
    imageAlt: "Black man reviewing wireframes on a laptop",
    body: [
      {
        heading: "Clarity is part of the experience",
        paragraphs: [
          "A product does not need to explain every detail at once. It does need to make the next useful action obvious. Clear labels, sensible defaults, and feedback after an action do more for trust than extra decoration.",
          "This is why product design starts with the work a person is trying to finish. The interface should support that work instead of making people learn the interface first.",
        ],
      },
      {
        heading: "Test the parts people skip",
        paragraphs: [
          "Teams often test the happy path and miss the moments around it. What happens when someone changes their mind, enters an unusual value, loses connection, or returns a week later?",
          "Those edges are where confidence is won. A good experience gives people a clear way forward when the first attempt does not go to plan.",
        ],
      },
    ],
  },
  {
    slug: "campaigns-need-somewhere-to-go",
    title: "Campaigns need somewhere to go",
    excerpt:
      "A strong campaign can earn attention and still underperform if the landing page, follow-up, or next step does not carry the idea forward.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "August 26, 2026",
    readTime: "5 min read",
    url: "/blog/campaigns-need-somewhere-to-go",
    image: "/services/campaign-content-design.png",
    imageAlt: "Black woman reviewing campaign layouts",
    body: [
      {
        heading: "The idea has to survive the handoff",
        paragraphs: [
          "A campaign rarely lives in one format. The thought needs to make sense in a short video, a social post, a landing page, and the message someone receives after they respond.",
          "That does not mean every asset should look identical. It means the audience should recognise the same point of view wherever they meet it.",
        ],
      },
      {
        heading: "Plan the next step early",
        paragraphs: [
          "Before a campaign goes live, decide what attention is meant to become. Is the next step a conversation, a sign-up, a visit, or a useful piece of information?",
          "When that answer is clear, creative and conversion work stop competing with each other. They become parts of the same experience.",
        ],
      },
    ],
  },
  {
    slug: "customer-relationships-live-in-the-handoffs",
    title: "Customer relationships live in the handoffs",
    excerpt:
      "Customers experience a business through the spaces between teams. A missed reply, repeated question, or broken promise can undo the care shown everywhere else.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "August 24, 2026",
    readTime: "5 min read",
    url: "/blog/customer-relationships-live-in-the-handoffs",
    image: "/services/crm-relationship-design.png",
    imageAlt: "Two Black colleagues discussing a customer workflow",
    body: [
      {
        heading: "Map what the customer actually sees",
        paragraphs: [
          "A CRM is more than a place to store names. It is the record that helps a team remember what was promised, what has happened, and what needs attention next.",
          "Start by following a real customer journey from first contact to follow-up. The gaps usually become visible quickly, especially where one person or system hands work to another.",
        ],
      },
      {
        heading: "Keep the human part visible",
        paragraphs: [
          "Automation is useful when it removes waiting and repetition. It becomes frustrating when a person cannot reach someone, correct an error, or get an answer that fits their situation.",
          "The goal is a smoother relationship, not a louder sequence of messages. Every automated step should make the next human decision easier.",
        ],
      },
    ],
  },
  {
    slug: "not-every-good-idea-needs-to-become-a-company",
    title: "Not every good idea needs to become a company",
    excerpt:
      "An early idea needs a useful test before it needs a name, a pitch deck, or a full product. Small experiments can reveal whether the problem is real and worth pursuing.",
    categories: ["Company"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "August 22, 2026",
    readTime: "4 min read",
    url: "/blog/not-every-good-idea-needs-to-become-a-company",
    image: "/services/visualcns-ventures.png",
    imageAlt: "Black man looking out from a loft window",
    body: [
      {
        heading: "Find the smallest honest test",
        paragraphs: [
          "The first question is not whether an idea sounds exciting. It is whether someone has the problem, recognises it, and will change their behaviour to solve it.",
          "A conversation, prototype, or manual version of the service can teach you more than a long planning cycle. The test should be small enough to run and clear enough to learn from.",
        ],
      },
      {
        heading: "Keep the option open",
        paragraphs: [
          "A test does not need to prove the whole future. It only needs to show what deserves another step and what should be left alone for now.",
          "That discipline protects good ideas from being buried under premature complexity. It also leaves room to change the shape of the opportunity as you learn.",
        ],
      },
    ],
  },
  {
    slug: "ai-works-best-when-the-workflow-is-clear",
    title: "AI works best when the workflow is clear",
    excerpt:
      "Adding AI to a messy process usually creates a faster version of the same mess. The better starting point is to understand the work, the decisions, and the places where people lose time.",
    categories: ["AI"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "August 20, 2026",
    readTime: "6 min read",
    url: "/blog/ai-works-best-when-the-workflow-is-clear",
    image: "/services/ai-design.png",
    imageAlt: "Black woman working with an AI interface on a laptop",
    body: [
      {
        heading: "Start with the work, not the tool",
        paragraphs: [
          "A useful AI feature begins with a job that already exists. Where does someone gather information, compare options, write a first draft, or repeat the same update across tools?",
          "Once that path is visible, it becomes easier to decide where AI can help and where a person should remain in control.",
        ],
      },
      {
        heading: "Design for review",
        paragraphs: [
          "People need to know what the system did, what it used, and what they can change. Review is not a failure of automation. It is part of making the result useful and trustworthy.",
          "The strongest AI experiences make the work lighter without hiding the important decisions behind a black box.",
        ],
      },
    ],
  },
  {
    slug: "effective-ways-to-boost-your-visibility-with-influencers",
    title: "How to Work with Influencers Without Wasting Your Budget",
    excerpt:
      "Influencer work is less about finding the biggest audience and more about finding a creator whose audience already cares about the problem your brand solves.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS",
    date: "August 26, 2026",
    readTime: "5 min read",
    url: "/blog/effective-ways-to-boost-your-visibility-with-influencers",
    image: "/blog/effective-ways-to-boost-your-visibility-with-influencers.png",
    imageAlt: "Black influencer filming an unboxing in a sunlit apartment",
    body: [
      {
        heading: "Choose the right kind of attention",
        paragraphs: [
          "Follower count is a quick way to compare creators, but it says little about whether the partnership will make sense. Start with the audience. What do they come to this person for, and does that overlap with the question your brand can answer?",
          "A smaller creator with a clear point of view can be a better fit than a large account whose audience expects something else. Relevance gives the work a chance to feel like a recommendation instead of an interruption.",
        ],
      },
      {
        heading: "Give the creator a real brief",
        paragraphs: [
          "The brief should explain the job, the audience, the useful proof, and the action you want people to take. It should also leave room for the creator to use their own language and format.",
          "People follow creators for their judgment and personality. A script that removes both usually produces an ad that feels out of place. Clear boundaries help the creator make the idea their own without losing the point.",
        ],
      },
      {
        heading: "Plan the handoff",
        paragraphs: [
          "Attention has to lead somewhere. Make sure the landing page, offer, sign-up flow, or sales conversation picks up the same idea the creator introduced.",
          "Then look past views. Track the actions that matter to the campaign, read the comments for objections, and use what you learn to improve the next brief.",
        ],
      },
    ],
  },
  {
    slug: "types-of-media-buying",
    title: "Media Buying Explained: Where Should Your Ads Run?",
    excerpt:
      "Media buying is the work of choosing and purchasing the places where people will meet your campaign. The right mix depends on the audience, the message, and the action that comes next.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS",
    date: "August 25, 2026",
    readTime: "6 min read",
    url: "/blog/types-of-media-buying",
    image: "/blog/types-of-media-buying.png",
    imageAlt: "Digital billboard and campaign placements above a busy Lagos street",
    body: [
      {
        heading: "Start with the audience",
        paragraphs: [
          "Media buying starts before a placement is chosen. Ask where the audience already spends time, what they are doing there, and how much attention the message needs.",
          "A short offer may work in a fast, repeated format. A more involved decision may need a place where people have time to read, compare, or ask questions.",
        ],
      },
      {
        heading: "Know what each channel can do",
        paragraphs: [
          "Television and radio can build broad familiarity. Outdoor can put a simple message into a specific place. Digital placements can be adjusted as people respond and can lead directly to a next step.",
          "These channels are not interchangeable. Treat each one as part of a job, then connect the jobs so the campaign feels like one experience wherever it appears.",
        ],
      },
      {
        heading: "Buy for the outcome",
        paragraphs: [
          "A low price does not make a placement efficient if it reaches the wrong people. Compare opportunities by the audience you can reach, the quality of the attention, and the action the placement supports.",
          "Keep a record of what was bought and what happened after it ran. That history gives the next campaign a better starting point than guesswork.",
        ],
      },
    ],
  },
  {
    slug: "traditional-vs-digital-media-buying-the-best-fit-for-your-brand",
    title: "Traditional or Digital Ads: Which Fits Your Brand?",
    excerpt:
      "Traditional and digital media solve different parts of the same problem. The better choice depends on the audience you need, the story you are telling, and how quickly you need to learn.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS",
    date: "August 20, 2026",
    readTime: "7 min read",
    url: "/blog/traditional-vs-digital-media-buying-the-best-fit-for-your-brand",
    image: "/blog/traditional-vs-digital-media-buying.png",
    imageAlt: "Newspaper and smartphone showing the same fictional campaign",
    body: [
      {
        heading: "The choice follows the job",
        paragraphs: [
          "If the job is to make a brand familiar across a place or a broad audience, television, radio, print, and outdoor can provide useful reach. They put the message into shared public spaces and routines.",
          "If the job is to test a message, reach a defined group, or move someone straight to a page, digital can offer more control. The channel should follow the job rather than a preference for one format.",
        ],
      },
      {
        heading: "Use the strengths together",
        paragraphs: [
          "A campaign does not have to choose one side. A broad placement can create recognition, while digital content gives interested people a way to learn more or take action.",
          "The connection needs to be deliberate. Carry the same promise, visual cue, or phrase across the campaign so people know they have found the right next step.",
        ],
      },
      {
        heading: "Leave room to learn",
        paragraphs: [
          "Digital reporting can show which messages and audiences are responding. Traditional media still needs a plan for learning through response codes, search behaviour, direct enquiries, or changes in demand.",
          "Good planning makes room for both kinds of evidence. The goal is a clearer decision about the next spend, not a report full of numbers that nobody uses.",
        ],
      },
    ],
  },
  {
    slug: "media-buying-strategies-to-maximise-advertising-roi",
    title: "How to Get More from Your Ad Budget",
    excerpt:
      "A bigger media budget cannot fix an unclear audience, a weak offer, or a broken next step. Better returns start with a campaign that gives every placement a clear job.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS",
    date: "August 18, 2026",
    readTime: "7 min read",
    url: "/blog/media-buying-strategies-to-maximise-advertising-roi",
    image: "/blog/media-buying-strategies-to-maximise-advertising-roi.png",
    imageAlt: "Media strategist reviewing campaign dashboards at a cluttered desk",
    body: [
      {
        heading: "Make the objective specific",
        paragraphs: [
          "A campaign cannot be judged well if every placement is expected to do everything. Decide whether the priority is familiarity, qualified enquiries, visits, sales, or another concrete action.",
          "The objective shapes the audience, the creative, the channel mix, and the way results are read. It also makes it easier to stop spending on work that is busy but not useful.",
        ],
      },
      {
        heading: "Spend where the message can work",
        paragraphs: [
          "Cheap inventory is expensive when the audience is wrong or the placement gives the message no chance to land. Look at context, attention, frequency, and the quality of the next step together.",
          "Keep the number of moving parts manageable. A smaller set of placements with a clear role is easier to learn from than a wide spread of activity that nobody can explain.",
        ],
      },
      {
        heading: "Read results as decisions",
        paragraphs: [
          "A report should tell the team what to keep, what to change, and what to stop. Compare the response from different audiences and messages, then connect that response to the business outcome that matters.",
          "Use the findings to improve the next round before the memory of the campaign disappears. That is how a budget gets more useful over time.",
        ],
      },
    ],
  },
  {
    slug: "media-planning-and-media-buying-understanding-the-key-differences",
    title: "Media Planning vs Media Buying: What's the Difference?",
    excerpt:
      "Media planning decides who the campaign needs to reach and how the work should fit together. Media buying turns that plan into real placements, dates, and spend.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS",
    date: "August 17, 2026",
    readTime: "6 min read",
    url: "/blog/media-planning-and-media-buying-understanding-the-key-differences",
    image: "/blog/media-planning-and-media-buying.png",
    imageAlt: "Two colleagues planning media placements around a table",
    body: [
      {
        heading: "Planning asks the bigger questions",
        paragraphs: [
          "A media plan sets the direction. It describes the audience, the campaign objective, the role of each channel, the timing, and the evidence the team will use to judge the work.",
          "It also forces useful choices. A campaign with limited attention and money needs to know which audience matters most and which message deserves the strongest support.",
        ],
      },
      {
        heading: "Buying makes the plan real",
        paragraphs: [
          "Buying covers the practical work of finding inventory, negotiating placements, booking dates, managing delivery, and checking that the campaign appears as agreed.",
          "Good buying brings information back to the plan. Availability, pricing, audience quality, and early response may show that a channel or placement needs to change.",
        ],
      },
      {
        heading: "Keep both teams close",
        paragraphs: [
          "Planning without careful buying can produce a smart strategy that never reaches the right people. Buying without planning can produce activity with no clear reason behind it.",
          "The best work keeps the two conversations connected from the first brief through the final report. Strategy guides the spend, and the spend teaches the strategy.",
        ],
      },
    ],
  },
  {
    slug: "why-your-brands-social-media-isnt-working",
    title: "Why Your Social Media Isn't Working",
    excerpt:
      "Posting more often will not fix a social channel that has no clear audience, point of view, or reason for people to return. Start with the job the channel needs to do.",
    categories: ["Insights"],
    source: "VisualCNS",
    author: "VisualCNS",
    date: "August 10, 2026",
    readTime: "8 min read",
    url: "/blog/why-your-brands-social-media-isnt-working",
    image: "/blog/why-your-brands-social-media-isnt-working.png",
    imageAlt: "Black founder checking her phone in a small product boutique",
    body: [
      {
        heading: "Give the channel a job",
        paragraphs: [
          "A social feed can help a brand explain its offer, answer questions, show how it works, build familiarity, or support a campaign. It does not need to do all of these things in every post.",
          "Choose the job that matters most right now. A clearer purpose makes decisions about topics, formats, and calls to action much easier.",
        ],
      },
      {
        heading: "Make the content recognisable",
        paragraphs: [
          "People should be able to tell what a brand cares about from more than its logo. Use a consistent point of view, a useful level of detail, and a voice that sounds like the people behind the business.",
          "The feed also needs enough variety to stay useful. Teach something, answer a real question, show the work, and give people a reason to continue the conversation.",
        ],
      },
      {
        heading: "Listen before you optimise",
        paragraphs: [
          "Reach and likes can show whether a post travelled, but they do not always explain why it mattered. Read replies, saves, direct messages, and the questions people ask before deciding what to make next.",
          "A healthy channel gets clearer as the team learns. Review a small set of posts together, keep what helped the audience, and drop the habits that only create noise.",
        ],
      },
    ],
  },
  // News was formerly the standalone /news section, now a blog category.
  {
    slug: "africa-agentic-ai-role",
    title: "Africa's part in agentic AI: the continent isn't just a market, it's a builder",
    excerpt:
      "Agentic AI is software that reasons, plans, and acts on its own. It is reshaping how products get built. Africa's young, mobile-first, multilingual talent base gives the continent a distinct role in that shift: not only as a place agents are deployed, but as a place they are designed, trained, and governed.",
    categories: ["AI"],
    source: "VisualCNS",
    author: "VisualCNS Editorial",
    date: "August 12, 2026",
    url: "/blog/africa-agentic-ai-role",
    image: "/blog/africa-agentic-ai-role.jpg",
    imageAlt: "Three young engineers watching an AI agent run on a monitor in a Lagos office",
    imageCredit: "VisualCNS",
    body: [
      {
        paragraphs: [
          "For most of the last decade, Africa's story in artificial intelligence was told in the language of adoption: which markets would take up the tools built elsewhere, how fast, and at what price. Agentic AI changes the frame. When software can reason through a goal, break it into steps, call other tools, and act with limited supervision, the interesting question stops being who uses the agent and becomes who designs, trains, and governs it. On that question, the continent has more to offer than it is usually credited for.",
          "The shift is real and it is fast. Agents now draft code, reconcile invoices, triage support queues, and run multi-step research that once needed a team. What they still lack is judgment about context, including the local language a customer actually speaks, the payment rail that actually clears, the regulatory line that actually matters. That context is exactly where African builders have an edge that no amount of compute buys.",
        ],
      },
      {
        heading: "A demographic and mobile-first advantage",
        paragraphs: [
          "Africa is the youngest continent on earth, with a median age under twenty and the fastest-growing pool of working-age people anywhere. That is not just a consumer statistic; it is a supply of engineers, annotators, product thinkers, and operators entering the field at the precise moment agentic systems need human oversight to be safe and useful.",
          "It is also a market that skipped the desktop era. Products here were born mobile, born low-bandwidth, and born around money that moves through a phone. Builders who cut their teeth making software work under those constraints tend to design agents that are frugal, resilient, and honest about failure, qualities that matter far beyond Lagos or Nairobi.",
        ],
      },
      {
        heading: "Language, data, and the problem of context",
        paragraphs: [
          "There are more than two thousand languages spoken across Africa, and the overwhelming majority are underserved by today's models. That gap is often described as a weakness. It is better understood as an unclaimed frontier. The teams that assemble high-quality datasets, evaluation benchmarks, and fine-tuned agents for Yoruba, Swahili, Amharic, Hausa, or Zulu are not doing charity work. They are building the moats that make an agent genuinely useful to hundreds of millions of people.",
          "Ownership of that data is the strategic question. An agent trained on African context, hosted on infrastructure the continent controls, serving users in their own language, is a fundamentally different asset from one rented wholesale from abroad. The choice between the two is being made right now, in procurement decisions and open-source contributions that rarely make headlines.",
        ],
      },
      {
        heading: "The real constraints",
        paragraphs: [
          "None of this is inevitable. Compute remains scarce and expensive; reliable power and connectivity are uneven; capital for deep-tech is thinner than in other regions; and a genuine risk exists that the continent is positioned only as a source of cheap data labeling rather than as an owner of the systems that data trains. Agentic AI can widen inequality as easily as it narrows it.",
          "The path through those constraints is not to wait for perfect infrastructure. It is to build narrow, high-value agents for concrete local problems in logistics, agriculture, health triage, financial inclusion, and public services, and to keep the data, the evaluation, and the governance close to home. Depth in a domain beats breadth on a leaderboard.",
        ],
      },
      {
        heading: "Building from here",
        paragraphs: [
          "This is the bet we are making at VisualCNS. We build software systems and AI tools from Lagos, and we run product businesses of our own, which means we deploy agents against our own problems before we ship them for anyone else. That posture keeps us honest about what these systems can and cannot do, and it keeps the context where it belongs: with the people who understand the ground.",
          "Africa's part in agentic AI will not be handed to it. But the ingredients (young talent, mobile-native instincts, untapped linguistic depth, and hard problems worth solving) are already here. The work is to build, own, and govern, rather than to wait and adopt.",
        ],
      },
    ],
  },
  {
    slug: "firms-donate-animal-farm-lagos-students",
    title: "AcademyPress and Ekenua&Co donate 1,500 copies of Animal Farm to Lagos students",
    excerpt:
      "Academy Press Plc and Ekenua & Co. Limited distributed 1,500 copies of George Orwell’s Animal Farm to students at three Lagos secondary schools, launching the Million Classics Programme to promote reading and critical thinking.",
    categories: ["Partnerships"],
    source: "The Guardian Nigeria",
    author: "Isaac Chibuife",
    date: "July 11, 2026",
    url: "https://guardian.ng/news/firms-donate-1500-copies-of-animal-farm-to-lagos-students/",
    image: "/news/animal-farm-lagos-students.jpg",
    imageAlt: "Secondary school students walking together on a school campus",
    imageCredit: "The Guardian Nigeria",
  },
  {
    slug: "honeywell-flour-fy-2026-profit-dividend",
    title: "Honeywell Flour’s FY 2026 profit hits N21.9 billion, declares 20 kobo dividend",
    excerpt:
      "Honeywell Flour Mills reported a 3.29% rise in full-year profit before tax to N21.896 billion, supported by lower cost of sales and stronger net finance income. The directors recommended a N1.59 billion dividend, equal to 20 kobo per share.",
    categories: ["Insights"],
    source: "Nairametrics",
    author: "Idika Aja",
    date: "May 31, 2026",
    url: "https://nairametrics.com/2026/05/31/honeywell-flours-fy-2026-profit-hits-n21-9-billion-declares-20-kobo-dividend/",
    image: "/news/honeywell-flour-mills.jpg",
    imageAlt: "Honeywell Flour Mills industrial facility in Lagos",
    imageCredit: "Honeywell Group via Nairametrics",
  },
  {
    slug: "new-platform-to-link-digital-discovery-with-real-events-launched",
    title: "New platform to link digital discovery with real events launched",
    excerpt:
      "Funseekas.com, a new social events ecosystem, has launched to transform how Africans discover and experience live events. The platform creates community-driven connections that extend beyond ticket purchase.",
    categories: ["Technology"],
    source: "The Guardian Nigeria",
    author: "Ogunnoiki",
    date: "June 21, 2025",
    url: "https://guardian.ng/news/nigeria/metro/new-platform-to-link-digital-discovery-with-real-events-launched/",
    image: "/news/funseekas-launch.jpg",
    imageAlt: "Jide Ogunnoiki at the launch of Funseekas",
    imageCredit: "The Guardian Nigeria",
  },
  {
    slug: "2026-msp-salary-guide",
    title: "Bowman Williams benchmarks 2026 MSP salaries across 3,500 interviews and 3,000 roles filled",
    excerpt:
      "Salary data benchmarked from over 3,500 interviews with MSP professionals and 3,000 MSP jobs filled.",
    categories: ["Research"],
    source: "Bowman Williams",
    author: "John Davenjay",
    date: "February 2026",
    url: "https://bowmanwilliams.com/msp-salary-guide/",
    image: "/news/msp-salary-guide.jpg",
    imageAlt: "Cover artwork for the 2026 MSP Salary Guide",
    imageCredit: "Bowman Williams",
  },
  {
    slug: "afrindependent-publications",
    title: "Afrindependent Institute publishes research advancing African economic sovereignty",
    excerpt:
      "Original research, essays, and frameworks advancing African intellectual and economic sovereignty through Africonomics.",
    categories: ["Research"],
    source: "Afrindependent Institute",
    author: "Manuel Tacanho",
    date: "2026",
    url: "https://www.afrindependent.org/publications?filter=latest_pub",
    image: "/news/afrindependent-publications.jpg",
    imageAlt: "Open books arranged around a reader",
    imageCredit: "Afrindependent Institute",
  },
  {
    slug: "shantanu-agarwal-mati-carbon",
    title: "Time: The World’s Most Influential Rising Stars (Shantanu Agarwal)",
    excerpt:
      "The entrepreneur turning crushed rock into climate action and a lifeline for smallholder farmers",
    categories: ["Technology"],
    source: "TIME",
    author: "Wendy Schmidt",
    date: "September 30, 2025",
    url: "https://time.com/collections/time100-next-2025/7318851/shantanu-agarwal/",
    image: "/news/shantanu-agarwal.jpg",
    imageAlt: "Shantanu Agarwal on stage at the TIME100 event",
    imageCredit: "Jemal Countess/Getty Images for TIME",
    imagePosition: "center 24%",
  },
  {
    slug: "bezos-earth-fund-earthshot-prize-48-climate-solutions",
    title: "Bezos Earth Fund to accelerate 48 transformative climate and nature solutions in collaboration with The Earthshot Prize",
    excerpt:
      "A $4.8 million partnership will scale breakthrough innovations tackling climate change and nature loss across the globe, backing 16 solutions a year for three years sourced from The Earthshot Prize's global pool of nominations.",
    categories: ["Partnerships"],
    source: "Bezos Earth Fund",
    author: "Press Release",
    date: "February 4, 2026",
    url: "https://www.bezosearthfund.org/news-and-insights/bezos-earth-fund-to-accelerate-48-transformative-climate-and-nature-solutions-in-collaboration-with-the-earthshot-prize",
    image: "/news/earthshot-climate-solutions.jpg",
    imageAlt: "Rolling green hills in north-west England",
    imageCredit: "Shutterstock via Bezos Earth Fund",
  },
]

function isPublished(post: BlogPost): boolean {
  return !post.publishAt || Date.parse(post.publishAt) <= Date.now()
}

/** Published posts, newest first. Call while rendering, not at module level, so scheduled posts appear on time. */
export function getBlogPosts(): BlogPost[] {
  return blogPosts.filter(isPublished).sort(
    (a, b) => new Date(b.publishAt ?? b.date).getTime() - new Date(a.publishAt ?? a.date).getTime(),
  )
}

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return blogPosts.find((post) => post.slug === slug && isPublished(post))
}

export function getBlogCategories(): BlogCategory[] {
  const used = new Set(getBlogPosts().flatMap((post) => post.categories))
  return BLOG_CATEGORIES.filter((category) => used.has(category))
}
