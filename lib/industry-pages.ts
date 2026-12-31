type Industry = {
  slug: string
  name: string
  headline: string
  description: string
  sections: [Section, Section, Section, Section]
  prompts: [string, string, string, string, string]
  closing: string
}

type Section = [heading: string, body: string]

export const industries: Industry[] = [
  {
    slug: "hvac",
    name: "HVAC",
    headline: "Find more customers for your HVAC business.",
    description: "Gaia researches your local market, finds potential customers and creates marketing campaigns for your heating and cooling services.",
    sections: [
      ["Know your local market.", "Discover other HVAC companies in your area, the keywords they rank for and the ads they run. Compare how they promote emergency repairs, installations and maintenance plans."],
      ["Find businesses that need your services.", "Look for apartment complexes, restaurants and office buildings in your service area. Gaia collects business names, websites, phone numbers, addresses and ratings where available."],
      ["Reach the right people.", "Identify property managers, facilities managers and business owners. Gaia helps you find decision-makers and drafts personalised emails introducing your services."],
      ["Market your services year-round.", "Create campaigns around AC installations, seasonal maintenance, heating repairs and commercial service contracts. Gaia prepares emails, social posts, ads and articles for each campaign."],
    ],
    prompts: [
      "Find property management companies in Atlanta.",
      "Research my top five HVAC competitors.",
      "Find restaurants that could use commercial AC maintenance.",
      "Create a summer AC installation campaign.",
      "Write an email introducing our annual maintenance plans.",
    ],
    closing: "Ready to grow your HVAC business?",
  },
  {
    slug: "dental-clinics",
    name: "Dental Clinics",
    headline: "Help more local families discover your dental clinic.",
    description: "Gaia studies nearby practices, finds community partners and prepares campaigns for the dental services you offer.",
    sections: [
      ["See how nearby clinics attract patients.", "Compare the search terms other practices rank for and the ads they run. See which clinics highlight evening appointments, family care or specific treatments."],
      ["Find partners in your neighbourhood.", "Look for local employers, schools and community centres that could share information about your clinic. Gaia gathers public websites, addresses and office numbers where available."],
      ["Introduce your practice.", "Find HR managers or community coordinators and draft an introduction. Tell them which services you offer and how their staff or members can contact your reception team."],
      ["Answer questions before the first visit.", "Turn your new patient information into a welcome email, a social post about what to bring and an article explaining what happens at a first appointment."],
    ],
    prompts: [
      "Compare how dental clinics near us advertise Saturday appointments.",
      "Find large employers within five miles of our practice.",
      "Look for community centres that host family events.",
      "Draft an introduction to our clinic for local HR managers.",
      "Plan a back-to-school dental check-up campaign.",
    ],
    closing: "Ready to introduce your clinic to more families?",
  },
  {
    slug: "restaurants",
    name: "Restaurants",
    headline: "Bring your restaurant to the next office lunch.",
    description: "Gaia finds nearby offices and event organisers, researches local catering offers and helps you pitch your menu to the people placing group orders.",
    sections: [
      ["Compare local lunch offers.", "See how nearby restaurants advertise group meals. Compare the menus, minimum orders and delivery options they publish to decide what to highlight in your own offer."],
      ["Find customers beyond the dining room.", "Search for coworking spaces, offices and event venues within your delivery area. Collect their websites, addresses and business phone numbers where available."],
      ["Meet the people who order for a crowd.", "Look for office managers and event coordinators. Draft a short email with your catering menu, group sizes and the notice you need for a lunch order."],
      ["Give each occasion its own campaign.", "Promote weekday lunch trays to offices, private dining to event planners or holiday menus to local teams. Gaia drafts emails, ads and social posts for each occasion."],
    ],
    prompts: [
      "Compare catering menus at five restaurants near us.",
      "Find coworking spaces in our delivery area.",
      "Look for event planners who organise corporate lunches.",
      "Write an email offering our lunch trays to office managers.",
      "Create a campaign for our private dining room in December.",
    ],
    closing: "Ready to pitch your next group order?",
  },
  {
    slug: "online-stores",
    name: "Online Stores",
    headline: "Find new buyers for your products.",
    description: "Gaia researches competing stores, finds potential stockists and prepares campaigns for shoppers and wholesale buyers.",
    sections: [
      ["See how shoppers find similar products.", "Explore the search terms competing stores rank for and the ads they run. Compare how they present bundles, shipping offers and new arrivals."],
      ["Build a list of potential stockists.", "Find independent shops, gift retailers and online boutiques that carry complementary products. Gaia gathers store websites, locations and contact details where available."],
      ["Pitch your range to buyers.", "Look for store owners and retail buyers. Draft a wholesale introduction that explains how your products fit their assortment and invites them to request a sample."],
      ["Plan your next product launch.", "Give Gaia a collection to promote. Prepare launch emails for shoppers, social posts for individual products and a separate pitch for retailers."],
    ],
    prompts: [
      "Which keywords do competing skincare stores rank for?",
      "Find independent gift shops that carry handmade candles.",
      "Look for retail buyers at the boutiques on my list.",
      "Draft a wholesale pitch for our new collection.",
      "Turn our best-selling products into a holiday gift guide.",
    ],
    closing: "Ready to put your products in front of new buyers?",
  },
  {
    slug: "law-firms",
    name: "Law Firms",
    headline: "Help businesses find your law firm.",
    description: "Gaia researches your practice area, identifies potential business clients and referral partners, and drafts content for your firm to review.",
    sections: [
      ["Understand how other firms describe their work.", "Compare the services local firms feature, the searches they rank for and their public ads. See how they explain work such as commercial leases or employment contracts."],
      ["Find businesses in your practice area.", "A commercial property team might look for developers and property managers. A corporate practice could start with local accountancy firms that work with growing businesses."],
      ["Build referral relationships.", "Identify partners and directors at relevant firms. Draft an introductory email outlining your practice areas and suggesting a conversation about where your work overlaps."],
      ["Explain what clients can expect.", "Prepare an article about a first consultation, a newsletter for business owners or a series of posts introducing your team. Your firm reviews the drafts before publication."],
    ],
    prompts: [
      "Compare how local firms describe commercial lease services.",
      "Find accountancy firms that work with small businesses in Manchester.",
      "Identify partners at the firms on my list.",
      "Draft an introduction for a potential referral partner.",
      "Outline an article about preparing for a first consultation.",
    ],
    closing: "Ready to introduce your firm to more businesses?",
  },
  {
    slug: "real-estate-agencies",
    name: "Real Estate Agencies",
    headline: "Make your agency known in the neighbourhoods you serve.",
    description: "Gaia researches competing agencies, finds local property businesses and builds campaigns around your listings and services.",
    sections: [
      ["Compare agencies by neighbourhood.", "See which local searches other agencies rank for and how they advertise listings, valuations and property management. Choose where to focus your next campaign."],
      ["Find potential listing partners.", "Search for developers, homebuilders and property management companies in your target areas. Collect business addresses, websites and phone numbers where available."],
      ["Introduce your agency to property teams.", "Find development directors or sales managers. Draft an email introducing your local experience and asking about upcoming properties they plan to bring to market."],
      ["Give each listing its own campaign.", "Share a listing page with Gaia to draft an open house invitation, social posts and ad copy. Create a separate campaign for homeowners considering a valuation."],
    ],
    prompts: [
      "Compare how agencies in Brooklyn advertise property valuations.",
      "Find residential developers working in Queens.",
      "Look for sales directors at these development companies.",
      "Draft a pitch for marketing a new apartment development.",
      "Create an open house campaign using this listing.",
    ],
    closing: "Ready to market your next listing?",
  },
]
