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
export const VS50_2017_COVER = "/vs50/2017-cover.png"
export const VS50_2026_COVER = "/vs50/2026-cover.png"
export const VS50_TOTAL = 50
export const VS50_PER_CATEGORY = 10

export const vs50Categories: Vs50Category[] = [
  {
    year: 2026,
    slug: "founders",
    title: "Founders",
    description: "People who started something new and made it work.",
    honorees: [],
  },
  {
    year: 2026,
    slug: "builders",
    title: "Builders",
    description: "Engineers, designers and product people behind the products others rely on.",
    honorees: [],
  },
  {
    year: 2026,
    slug: "backers",
    title: "Backers",
    description: "Investors, mentors and programmes that helped young companies get going.",
    honorees: [],
  },
  {
    year: 2026,
    slug: "operators",
    title: "Operators",
    description: "The people who turned early ideas into teams, sales and steady growth.",
    honorees: [],
  },
  {
    year: 2026,
    slug: "community",
    title: "Community",
    description: "Organisers, writers, educators and influencers who opened doors for other founders.",
    honorees: [],
  },
]

/** The groups for one year, each with only that year's honorees. */
export function vs50CategoriesFor(year: number): Vs50Category[] {
  return vs50Categories
    .filter((category) => category.year === year)
    .map((category) => ({ ...category, honorees: category.honorees.filter((honoree) => honoree.year === year) }))
}
