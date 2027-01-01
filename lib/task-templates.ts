/** A suggested task. It is only a prompt: Start sends it to Gaia as the first message of a new chat. */
export type TaskTemplate = { key: string; icon: string; title: string; prompt: string; home?: boolean }

export const TASK_TEMPLATES: TaskTemplate[] = [
  { key: "welcome-notes", icon: "/task-icons/welcome-notes.svg", home: true, title: "Welcome new customers",
    prompt: "Draft a warm welcome email for each customer added in the last 7 days. Save each as a draft for me to send." },
  { key: "weekly-summary", icon: "/task-icons/weekly-summary.svg", home: true, title: "Review your week",
    prompt: "Write a short summary of my week: campaigns, customer follow-ups and anything that needs me. Save it as a document." },
  { key: "find-leads", icon: "/task-icons/find-leads.svg", title: "Find new leads",
    prompt: "Search the web for up to 10 companies that would be a good fit for what we sell. Give me each one's name, website and why they fit." },
  { key: "score-leads", icon: "/task-icons/score-leads.svg", title: "Score your leads",
    prompt: "Score each new or contacted lead from 1 to 10 on how well it fits, and tell me why." },
  { key: "lead-intros", icon: "/task-icons/lead-intros.svg", title: "Draft lead intros",
    prompt: "Draft a short, personal intro email for each new lead that has an email address and hasn't been contacted. Save each as a draft for me to send." },
  { key: "check-ins", icon: "/task-icons/check-ins.svg", title: "Draft check-in emails",
    prompt: "Draft a friendly check-in email for each customer we haven't been in touch with for 30 days or more. Save each as a draft for me to send." },
  { key: "clean-customers", icon: "/task-icons/clean-customers.svg", title: "Clean up customer records",
    prompt: "Fix our customer records: tidy names and emails, fill in missing details you can find, and tell me about likely duplicates." },
  { key: "draft-ads", icon: "/task-icons/draft-ads.svg", title: "Draft a new ad",
    prompt: "Write one new ad for our products, with a headline, text and call to action. Save it as a draft ad." },
  { key: "newsletter", icon: "/task-icons/newsletter.svg", title: "Write the newsletter",
    prompt: "Write this month's newsletter featuring our products, with a short intro, a section per product and a call to action. Save it as a document." },
  { key: "product-descriptions", icon: "/task-icons/product-descriptions.svg", title: "Write product descriptions",
    prompt: "Write a clear, selling description for each product that has none, and save it on the product." },
  { key: "fix-listings", icon: "/task-icons/fix-listings.svg", title: "Fix product listings",
    prompt: "Check each product listing for a missing category, type or tags, fix what you can, and tell me what needs me, such as a missing image or price." },
]
