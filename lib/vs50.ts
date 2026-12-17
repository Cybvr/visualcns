/**
 * VS50: fifty people changing how startups are built and run.
 * Honorees are added here as they are confirmed. Until a slot has a name it
 * shows as "To be announced" on /vs50.
 */
export type Vs50Honoree = {
  name: string
  company: string
  role: string
  /** One or two sentences on what they changed. */
  note: string
  imageUrl?: string
  link?: string
}

export type Vs50Category = {
  slug: string
  title: string
  description: string
  honorees: Vs50Honoree[]
}

export const VS50_TOTAL = 50
export const VS50_PER_CATEGORY = 10

export const vs50Categories: Vs50Category[] = [
  {
    slug: "founders",
    title: "Founders",
    description: "People who started something new and made it work.",
    honorees: [],
  },
  {
    slug: "builders",
    title: "Builders",
    description: "Engineers, designers and product people behind the products others rely on.",
    honorees: [],
  },
  {
    slug: "backers",
    title: "Backers",
    description: "Investors, mentors and programmes that helped young companies get going.",
    honorees: [],
  },
  {
    slug: "operators",
    title: "Operators",
    description: "The people who turned early ideas into teams, sales and steady growth.",
    honorees: [],
  },
  {
    slug: "community",
    title: "Community",
    description: "Organisers, writers and educators who opened doors for other founders.",
    honorees: [],
  },
]
