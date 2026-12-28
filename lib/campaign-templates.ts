/** A ready-made campaign. Start sends it to Gaia as the first message of a new chat, and Gaia sets the campaign up. */
export type CampaignTemplate = { key: string; icon: string; title: string; goal: string }

export const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
  { key: "launch-product", icon: "/task-icons/draft-ads.svg", title: "Launch a new product",
    goal: "Get the first orders for a new product from the people most likely to want it." },
  { key: "find-customers", icon: "/task-icons/find-leads.svg", title: "Find new customers",
    goal: "Find businesses that fit what we sell and get them to reply and book a call." },
  { key: "sell-online", icon: "/task-icons/stock-reorders.svg", title: "Sell more online",
    goal: "Bring more people to our online store and turn them into orders." },
  { key: "get-bookings", icon: "/task-icons/check-ins.svg", title: "Get more bookings",
    goal: "Fill our calendar with bookings from people who need our service soon." },
  { key: "promote-offer", icon: "/task-icons/payment-requests.svg", title: "Promote an offer",
    goal: "Get people to take up a limited-time offer before it ends." },
  { key: "fill-event", icon: "/campaign-icons/fill-event.svg", title: "Fill an event",
    goal: "Get the right people to sign up for our event and show up." },
  { key: "new-area", icon: "/campaign-icons/new-area.svg", title: "Open in a new area",
    goal: "Win our first customers in a place we haven't sold to before." },
  { key: "get-known", icon: "/task-icons/newsletter.svg", title: "Get known",
    goal: "Help more of the right people know who we are and what we do, with useful posts and articles." },
]

/** The message Start sends to Gaia. */
export const campaignPrompt = ({ title, goal }: CampaignTemplate) =>
  `Start a new campaign called "${title}". Goal: ${goal} Create it with what you already know about our company, then suggest the first step.`

/** The message New campaign sends to Gaia. */
export const NEW_CAMPAIGN_PROMPT =
  "I want to start a new campaign. Ask me what it should achieve, then create it with what you already know about our company and suggest the first step."
