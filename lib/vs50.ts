/**
 * VS50: fifty people changing how startups are built and run.
 * Honorees are added here as they are confirmed. Until a slot has a name it
 * shows as "To be announced" on /vs50.
 */
export type Vs50Honoree = {
  /** The VS50 year this person was named in. */
  year: number
  name: string
  company: string
  role: string
  /** One or two sentences on what they changed. */
  note: string
  imageUrl?: string
  link?: string
}

export type Vs50Category = {
  /** The VS50 year this group belongs to. */
  year: number
  slug: string
  title: string
  description: string
  honorees: Vs50Honoree[]
}

/** The year shown on /vs50. */
export const VS50_YEAR = 2026
export const VS50_TOTAL = 50
export const VS50_PER_CATEGORY = 10

export const vs50Categories: Vs50Category[] = [
  {
    year: 2026,
    slug: "founders",
    title: "Founders",
    description: "These are people who started new companies and turned them into working businesses.",
    honorees: [],
  },
  {
    year: 2026,
    slug: "builders",
    title: "Builders",
    description: "These are the engineers, designers and product leads who built tools that other businesses now depend on.",
    honorees: [],
  },
  {
    year: 2026,
    slug: "backers",
    title: "Backers",
    description: "These are the investors, mentors and programmes that helped young companies get started.",
    honorees: [],
  },
  {
    year: 2026,
    slug: "operators",
    title: "Operators",
    description: "These are the people who turned early ideas into working teams and steady sales.",
    honorees: [],
  },
  {
    year: 2026,
    slug: "community",
    title: "Community",
    description: "These are the organisers, writers and teachers who made it easier for other founders to begin.",
    honorees: [],
  },
]

/** The groups for one year, each with only that year's honorees. */
export function vs50CategoriesFor(year: number): Vs50Category[] {
  return vs50Categories
    .filter((category) => category.year === year)
    .map((category) => ({ ...category, honorees: category.honorees.filter((honoree) => honoree.year === year) }))
}
