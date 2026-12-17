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
  sourceUrl?: string
  photoCredit?: {
    author: string
    sourceUrl: string
    license: string
    licenseUrl: string
  }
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
    honorees: [
      {
        year: 2026,
        name: "Tosin Eniolorunda",
        company: "Moniepoint",
        role: "Co-founder and group CEO",
        note: "Moniepoint’s microfinance bank reported disbursing over ₦1 trillion in credit to small businesses in 2025.",
        sourceUrl: "https://ng.moniepoint.com/blog/moniepoint-celebrates-a-decade-of-impact-microfinance-bank-disburses-over-naira1-trillion-in-credit-to-empower-small-businesses-in-2025",
        // Photo from https://elisanetwork.com/news/Tosin-Eniolorunda/
        imageUrl: "/vs50/2026/tosin-eniolorunda.jpg",
      },
      {
        year: 2026,
        name: "Femi Aluko",
        company: "Chowdeck",
        role: "Co-founder and CEO",
        note: "Built a delivery channel for restaurants and shops. Endeavor reported nearly 9,000 vendors in 14 cities in Nigeria and Ghana in October 2026.",
        sourceUrl: "https://nigeria.endeavor.org/chowdeck-co-founders-join-endeavor-nigerias-global-network/",
        // Photo from https://thecondia.com/people/femi-aluko/
        imageUrl: "/vs50/2026/femi-aluko.jpg",
      },
      {
        year: 2026,
        name: "Samuel Okwuada",
        company: "Remedial Health",
        role: "Co-founder and CEO",
        note: "Gives independent pharmacies tools to source medicines, manage inventory, and finance stock.",
        sourceUrl: "https://www.remedial.health/about-us",
      },
      {
        year: 2026,
        name: "Affiong Williams",
        company: "ReelFruit",
        role: "Founder and CEO",
        note: "Built a Nigerian fruit-processing and export business that trains local farmers and creates demand for their produce.",
        sourceUrl: "https://agrinnovators.org/impact-stories/impact-story-reelfruit/",
        imageUrl: "/vs50/2026/affiong-williams.png",
        photoCredit: {
          author: "NdaniTV",
          sourceUrl: "https://commons.wikimedia.org/wiki/File:Affiong_Williams_Young_CEO.png",
          license: "CC BY 3.0",
          licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
        },
      },
      {
        year: 2026,
        name: "Seun Alley",
        company: "Fez Delivery",
        role: "Co-founder and CEO",
        note: "Built a last-mile delivery network that helps merchants reach customers beyond Nigeria’s largest cities.",
        sourceUrl: "https://acasia.ventures/founder/seun-alley/",
      },
      {
        year: 2026,
        name: "Shola Akinlade",
        company: "Paystack",
        role: "Co-founder and CEO",
        note: "Built payment infrastructure for African businesses. In November 2026, he said Paystack served more than 400,000 businesses and processed over $15 billion annually.",
        sourceUrl: "https://techpoint.africa/news/paystack-15bn-solana-breakpoint/",
        // Photo from https://restofworld.org/profile/shola-akinlade/
        imageUrl: "/vs50/2026/shola-akinlade.jpg",
      },
      {
        year: 2026,
        name: "Damilola Olokesusi",
        company: "Shuttlers",
        role: "Co-founder and CEO",
        note: "Built shared transport for Nigerian commuters and employers. Shuttlers reported ten million trips by June 2026 and made its bus routes available on Google Maps.",
        sourceUrl: "https://techcabal.com/2026/06/08/shuttlers-integrates-bus-routes-into-google-maps-transit/",
        // Photo from https://awards.thefutureafrica.com/people/damilola-olokesusi/
        imageUrl: "/vs50/2026/damilola-olokesusi.jpg",
      },
      {
        year: 2026,
        name: "Oluwasoga Oni",
        company: "MDaaS Global",
        role: "Co-founder and CEO",
        note: "Built the company behind BeaconHealth, a network of diagnostic clinics that gives Nigerian patients and providers more places to access testing.",
        sourceUrl: "https://www.mdaas.io/resources/mdaas-global-ceo-receives-inaugural-mit-africa-business-club-alumni-impact-award",
      },
      {
        year: 2026,
        name: "Temie Giwa-Tubosun",
        company: "LifeBank",
        role: "Founder and CEO",
        note: "Built a logistics network that helps hospitals source and receive blood, oxygen, and other essential medical supplies.",
        sourceUrl: "https://africarenewal.un.org/en/magazine/temie-giwa-tubosun-nigerian-entrepreneur-delivering-blood-patients",
        // Photo from https://www.womenlifthealth.org/profile/temie-giwa-tubosun/
        imageUrl: "/vs50/2026/temie-giwa-tubosun.jpg",
      },
      {
        year: 2026,
        name: "Jemima Damina",
        company: "Neptune3 Studios",
        role: "Co-founder and producer",
        note: "Co-founded a Nigerian production studio and executive-produced Best Friends in the World, a teen drama released directly to audiences online.",
        sourceUrl: "https://www.neptune3studios.com/bestfriendsintheworld",
      },
    ],
  },
  {
    year: 2026,
    slug: "builders",
    title: "Builders",
    description: "Engineers, designers and product people behind the products others rely on.",
    honorees: [
      {
        year: 2026,
        name: "Segun Adebayo",
        company: "Chakra UI",
        role: "Creator",
        note: "Built an open-source component library that helps teams ship accessible interfaces without building every component from scratch.",
        sourceUrl: "https://github.com/readme/stories/segun-adebayo",
        // Photo from https://github.com/segunadebayo
        imageUrl: "/vs50/2026/segun-adebayo.jpg",
      },
      {
        year: 2026,
        name: "Douglas Kendyson",
        company: "Selar",
        role: "Founder and CEO",
        note: "Built storefront and payment tools for digital creators. Techpoint reported ₦18 billion in creator payouts on Selar in 2025.",
        sourceUrl: "https://techpoint.africa/insight/nigerias-creator-economy-may-finally-be-coming-of-age/",
        // Photo from https://thecondia.com/people/douglas-kendyson/
        imageUrl: "/vs50/2026/douglas-kendyson.jpg",
      },
      {
        year: 2026,
        name: "Musty Mustapha",
        company: "Kuda",
        role: "Co-founder and former CTO",
        note: "Led the decision to build Kuda’s core banking software in-house, giving the team control over its own banking infrastructure.",
        sourceUrl: "https://techcabal.com/2026/03/03/how-nigerian-neobank-kuda-built-its-in-house-core-banking-application/",
      },
      {
        year: 2026,
        name: "Ebi Atawodi",
        company: "YouTube Studio",
        role: "Product leader",
        note: "Led product work on YouTube Studio, the tools creators use to manage their channels and publish their work.",
        sourceUrl: "https://blog.youtube/inside-youtube/ebi-atawodi/",
        // Photo from https://blog.youtube/inside-youtube/ebi-atawodi/
        imageUrl: "/vs50/2026/ebi-atawodi.jpg",
      },
      {
        year: 2026,
        name: "Chidi Williams",
        company: "Rulebase",
        role: "Co-founder and CTO",
        note: "Built Buzz, an open-source offline transcription tool. His Y Combinator profile reports more than 300,000 downloads.",
        sourceUrl: "https://www.ycombinator.com/companies/rulebase",
      },
      {
        year: 2026,
        name: "Felix Ike",
        company: "Moniepoint",
        role: "Co-founder and CTO",
        note: "Built the technology behind Moniepoint’s payment and banking services. Its engineering team has also developed AI contact-centre tools for customers.",
        sourceUrl: "https://cloud.google.com/customers/moniepoint",
      },
      {
        year: 2026,
        name: "Matilda Ipeh Anashie",
        company: "Wowzi",
        role: "Product design lead",
        note: "Designed Wowzi Pay, an in-app wallet for creators, and redesigned campaign setup so advertisers could launch campaigns themselves.",
        sourceUrl: "https://www.matildaanashie.com/work/wowzi/",
      },
      {
        year: 2026,
        name: "Kelvin Omereshone",
        company: "Sails.js",
        role: "Lead maintainer",
        note: "Maintains Sails.js and created the Boring JavaScript Stack, giving developers a starting point for building and deploying full-stack apps.",
        sourceUrl: "https://github.com/DominusKelvin",
        // Photo from https://github.com/DominusKelvin
        imageUrl: "/vs50/2026/kelvin-omereshone.jpg",
      },
      {
        year: 2026,
        name: "Olaide Arike Kaffo",
        company: "Strategyzer",
        role: "Senior product designer",
        note: "Redesigned tools for delivering enterprise programmes. Her case study reports that preparing a programme fell from two days to about thirty minutes.",
        sourceUrl: "https://www.olaide.design/case-studies/strategyzer-saas/index.html",
      },
      {
        year: 2026,
        name: "Olaoluwa Osuntokun",
        company: "Lightning Labs",
        role: "Co-founder and CTO",
        note: "Helped develop Taproot Assets, an open protocol and SDK that developers can use to build stablecoin payment products on the Lightning Network.",
        sourceUrl: "https://lightning.engineering/posts/2026-06-23-tapd-0.8-launch/",
        // Photo from https://github.com/Roasbeef
        imageUrl: "/vs50/2026/olaoluwa-osuntokun.jpg",
      },
    ],
  },
  {
    year: 2026,
    slug: "backers",
    title: "Backers",
    description: "Investors, mentors and programmes that helped young companies get going.",
    honorees: [
      {
        year: 2026,
        name: "Kola Aina",
        company: "Ventures Platform",
        role: "Founding and managing partner",
        note: "Built a Lagos-based early-stage investment firm. Ventures Platform closed its second fund at a reported $84 million in 2026.",
        sourceUrl: "https://nairametrics.com/2026/08/26/ventures-platform-secures-84-million-for-second-pan-african-tech-fund/",
        // Photo from https://www.venturesplatform.com/team
        imageUrl: "/vs50/2026/kola-aina.jpg",
      },
      {
        year: 2026,
        name: "Eloho Omame",
        company: "FirstCheck Africa",
        role: "Co-founder",
        note: "Helped create a path to first institutional capital for women-led startups through FirstCheck Africa.",
        sourceUrl: "https://www.firstcheck.africa/",
        // Photo from https://www.tlcomcapital.com/team/eloho-omame
        imageUrl: "/vs50/2026/eloho-omame.jpg",
      },
      {
        year: 2026,
        name: "Tokunboh Ishmael",
        company: "Alitheia Capital",
        role: "Co-founder",
        note: "Helped build a fund that invests in growing African businesses through a gender lens. Its investments include Nigerian food processor ReelFruit.",
        sourceUrl: "https://thealitheia.com/a-partnership-in-progress-alitheia-capital-and-reelfruit-driving-gender-lens-impact-in-nigeria/",
      },
      {
        year: 2026,
        name: "Tony Elumelu",
        company: "Tony Elumelu Foundation",
        role: "Founder",
        note: "His foundation and its partners selected 3,200 African entrepreneurs in 2026 for seed funding, training, and mentorship.",
        sourceUrl: "https://www.tonyelumelufoundation.org/news/the-tony-elumelu-foundation-announces-2026-cohort-of-3200-african-entrepreneurs",
        imageUrl: "/vs50/2026/tony-elumelu.jpg",
        photoCredit: {
          author: "Heirs Holdings",
          sourceUrl: "https://commons.wikimedia.org/wiki/File:Photograph_of_Tony_Elumelu.jpg",
          license: "CC0 1.0",
          licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
        },
      },
      {
        year: 2026,
        name: "Iyinoluwa Aboyeji",
        company: "Future Africa",
        role: "Founding partner",
        note: "Future Africa reports backing more than 130 founders across 16 countries from 2020 to 2026 through capital and coaching.",
        sourceUrl: "https://future.africa/how-we-build",
        imageUrl: "/vs50/2026/iyinoluwa-aboyeji.jpg",
        photoCredit: {
          author: "World Economic Forum / Stephen Porter",
          sourceUrl: "https://commons.wikimedia.org/wiki/File:YGL_Alumni_Annual_Summit_2018_(44711810794).jpg",
          license: "CC BY 2.0",
          licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
        },
      },
      {
        year: 2026,
        name: "Maya Horgan Famodu",
        company: "Ingressive Capital",
        role: "Founder and managing partner",
        note: "Built a Lagos-based venture fund that writes early cheques for African technology startups and supports the teams as they grow.",
        sourceUrl: "https://ingressivecapital.com/top-venture-capital-firms-in-africa/",
        imageUrl: "/vs50/2026/maya-horgan-famodu.jpg",
        photoCredit: {
          author: "Incubate Productions",
          sourceUrl: "https://commons.wikimedia.org/wiki/File:Maya_Horgan_Famodu_issues_intl_vc4a.png",
          license: "CC BY 3.0",
          licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
        },
      },
      {
        year: 2026,
        name: "Yele Bademosi",
        company: "Microtraction",
        role: "Founding partner",
        note: "Co-founded Microtraction to provide early funding and mentorship. Its pre-seed investments include Cowrywise and Lemonade Finance, now LemFi.",
        sourceUrl: "https://www.microtraction.com/post/microtraction-announces-the-first-close-of-its-community-fund-for-early-stage-african-startups",
      },
      {
        year: 2026,
        name: "Yemi Keri",
        company: "RiTA Investment Network",
        role: "General partner",
        note: "Helped build an investment network for early-stage, women-led businesses in Nigeria, backed by FSD Africa and the UK government in 2026.",
        sourceUrl: "https://fsdafrica.org/uk-government-and-fsd-africa-partner-to-unlock-investment-for-women-led-businesses-in-nigeria/",
      },
      {
        year: 2026,
        name: "Olumide Soyombo",
        company: "Voltron Capital",
        role: "Co-founder and managing partner",
        note: "Built an early-stage funding route for African technology founders through Voltron Capital, alongside his work as an angel investor.",
        sourceUrl: "https://www.voltron.africa/en/team/olumide",
        // Photo from https://dawncommission.org/2025/03/22/
        imageUrl: "/vs50/2026/olumide-soyombo.jpg",
      },
      {
        year: 2026,
        name: "Fatoumata Bâ",
        company: "Janngo Capital",
        role: "Founder and executive chair",
        note: "Built a gender-lens venture firm that backs businesses across Africa. In 2026, Janngo led GoCab’s $15 million equity round for electric mobility.",
        sourceUrl: "https://www.janngo.com/mobility-fintech-gocab-raises-45m-to-scale-electric-mobility-and-financial-inclusion-across-africa/",
        // Photo from https://worth.com/person/fatoumata-ba/
        imageUrl: "/vs50/2026/fatoumata-ba.jpg",
      },
    ],
  },
  {
    year: 2026,
    slug: "operators",
    title: "Operators",
    description: "The people who turned early ideas into teams, sales and steady growth.",
    honorees: [
      {
        year: 2026,
        name: "Amandine Lobelle",
        company: "Paystack",
        role: "Chief operating officer",
        note: "Helped guide Paystack through expansion and its move to profitability. She discussed the operating decisions behind that shift in 2026.",
        sourceUrl: "https://www.youtube.com/watch?v=WNy0AuPNZzw",
      },
      {
        year: 2026,
        name: "Odunayo Eweniyi",
        company: "Piggyvest",
        role: "Co-founder and COO",
        note: "Helped grow Piggyvest from a small team to a savings platform that reported more than six million users at its tenth anniversary.",
        sourceUrl: "https://blog.piggyvest.com/save/announcement/piggyvest-at-10-anniversary-gala/",
        imageUrl: "/vs50/2026/odunayo-eweniyi.jpg",
        photoCredit: {
          author: "Kojomo",
          sourceUrl: "https://commons.wikimedia.org/wiki/File:Odunayo_Eweniyi.jpg",
          license: "CC BY-SA 4.0",
          licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        },
      },
      {
        year: 2026,
        name: "Anita Eboigbe",
        company: "Big Cabal Media",
        role: "Chief operating officer",
        note: "Builds the teams and processes behind TechCabal, Zikoko, and TC Insights, helping the media group grow sustainably.",
        sourceUrl: "https://www.worldbank.org/en/events/2025/10/27/entertaining-change-next-generation-media-partnerships-for-socia",
      },
      {
        year: 2026,
        name: "Chika Nwosu",
        company: "PalmPay Nigeria",
        role: "Managing director",
        note: "Oversaw an operation that uses agents and regional offices to support merchants and customers across Nigeria.",
        sourceUrl: "https://guardian.ng/news/fintech-bank-expands-offices-nationwide-to-deepen-financial-inclusion/",
      },
      {
        year: 2026,
        name: "Temidayo Ojo",
        company: "Jumia Nigeria",
        role: "CEO",
        note: "Took over Jumia’s Nigerian operation in 2025, using its JForce agent network to expand access to e-commerce.",
        sourceUrl: "https://group.jumia.com/news/weve-been-at-the-forefront-of-e-commerce-setting-trends-driving-adoption-across-the-market-jumia-nigeria-ceo",
      },
      {
        year: 2026,
        name: "Ladun Awobokun",
        company: "FilmOne",
        role: "Chief content officer",
        note: "Leads content at FilmOne and helps Nigerian producers bring their films to cinema audiences through a distribution network.",
        sourceUrl: "https://nollywire.com/news/ladun-awobokun-filmone-nollywood-distribution",
      },
      {
        year: 2026,
        name: "Oyin Solebo",
        company: "Cascador",
        role: "Chief operating officer",
        note: "Previously led the Lagos Techstars accelerator. At Cascador she oversees the delivery of programmes that support founders as they scale.",
        sourceUrl: "https://cascador.org/cascador-appoints-oyin-solebo-as-coo-to-drive-scale-and-operational-excellence-across-african-ventures/",
      },
      {
        year: 2026,
        name: "Adenike Macaulay",
        company: "Wakanow",
        role: "CEO",
        note: "Helped expand Wakanow’s travel operation in 2026 through digital booking services and more physical travel centres across Nigeria.",
        sourceUrl: "https://www.thisdaylive.com/2026/08/31/wakanow-expands-travel-ecosystem-with-direct-umrah-visa-authority-new-digital-platforms-more-physical-travel-centers-across-nigeria/",
      },
      {
        year: 2026,
        name: "Chinwe Uzoho",
        company: "Network International",
        role: "Regional managing director, West and Central Africa",
        note: "Led the regional team during the 2026 launch of Network One, a payments platform for banks and businesses in Nigeria.",
        sourceUrl: "https://www.brandtimes.com.ng/network-international-launches-network-one-payment-platform-in-nigerian-market/",
      },
      {
        year: 2026,
        name: "Damilola Teidi",
        company: "Ventures Platform",
        role: "Principal, Platform and Networks",
        note: "Leads post-investment support for founders, helping them tap into expertise and networks as they build their companies.",
        sourceUrl: "https://www.venturesplatform.com/stories/beyond-capital-how-platform-driven-support-is-shaping-startup-success",
      },
    ],
  },
  {
    year: 2026,
    slug: "community",
    title: "Community",
    description: "Organisers, writers, educators and influencers who opened doors for other founders.",
    honorees: [
      {
        year: 2026,
        name: "Ada Nduka Oyom",
        company: "She Code Africa",
        role: "Founder and executive director",
        note: "Built pathways into tech for African women and girls through training, mentorship, and local communities.",
        sourceUrl: "https://summit.shecodeafrica.org/",
      },
      {
        year: 2026,
        name: "Peace Itimi",
        company: "Founders Connect",
        role: "Founder and host",
        note: "Built a resource for African entrepreneurs through in-depth founder interviews and live events, including the 2026 Lagos edition.",
        sourceUrl: "https://techcabal.com/2026/07/01/founders-connect-live-in-lagos-is-back/",
        // Photo from https://brightonseo.com/people/peace-itimi
        imageUrl: "/vs50/2026/peace-itimi.jpg",
      },
      {
        year: 2026,
        name: "Nneka Okekearu",
        company: "Enterprise Development Centre",
        role: "Director",
        note: "Leads the entrepreneurship centre at Pan-Atlantic University, which offers practical training and mentorship including programmes for women-led businesses.",
        sourceUrl: "https://businessday.ng/companies/article/more-female-entrepreneurs-gain-tech-business-skills-through-standard-chartered-edc-cohort/",
      },
      {
        year: 2026,
        name: "Samson Goddy",
        company: "Open Source Community Africa",
        role: "Co-founder",
        note: "Helped build a community that supports African developers in contributing to and maintaining open-source projects.",
        sourceUrl: "https://github.com/readme/stories/samson-goddy",
        imageUrl: "/vs50/2026/samson-goddy.jpg",
        photoCredit: {
          author: "Farid Novelo",
          sourceUrl: "https://commons.wikimedia.org/wiki/File:Samson_Goddy_Headshot.jpg",
          license: "GFDL",
          licenseUrl: "https://www.gnu.org/licenses/fdl-1.3.html",
        },
      },
      {
        year: 2026,
        name: "Fisayo Fosudo",
        company: "Independent",
        role: "Creator and educator",
        note: "Teaches creators how to earn from their work and build sustainable businesses, including through workshops with Selar.",
        sourceUrl: "https://selar.com/t1f17k31s0",
        // Photo from https://www.youtube.com/channel/UCWHECOBvlhosLKVTHvw-3qw
        imageUrl: "/vs50/2026/fisayo-fosudo.jpg",
      },
      {
        year: 2026,
        name: "Tayo Aina",
        company: "Leenkies",
        role: "Filmmaker and founder",
        note: "Shared the economics of building a creator business and built Leenkies, a tool for creators to manage links and payments.",
        sourceUrl: "https://techcabal.com/2026/02/28/digital-nomads-tayo-aina/",
        // Photo from https://www.youtube.com/channel/UC8p_y3iHPe-n3zRfXK2czWA
        imageUrl: "/vs50/2026/tayo-aina.jpg",
      },
      {
        year: 2026,
        name: "Tomiwa Aladekomo",
        company: "Big Cabal Media",
        role: "CEO",
        note: "Helped build Moonshot by TechCabal into a gathering where founders, funders, and operators can meet. It returned for a fourth Lagos edition in 2026.",
        sourceUrl: "https://techcabal.com/2026/05/04/moonshot-by-techcabal-returns-for-fourth-edition/",
        imageUrl: "/vs50/2026/tomiwa-aladekomo.jpg",
        photoCredit: {
          author: "Jennifer 8. Lee",
          sourceUrl: "https://commons.wikimedia.org/wiki/File:Tomiwa_Aladekomo_at_the_International_Journalism_Festival_2024_in_Perugia,_Italy_5.jpg",
          license: "CC BY-SA 4.0",
          licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        },
      },
      {
        year: 2026,
        name: "Modupe Odele",
        company: "Vazi Legal",
        role: "Founding partner",
        note: "Helps founders navigate fundraising and governance through her legal practice and has taught startup funding basics through public founder education.",
        sourceUrl: "https://podcasts.apple.com/us/podcast/legal-essentials-startup-funding-for-founders/id1639069499?i=1000577064980",
      },
      {
        year: 2026,
        name: "Ndidi Okonkwo Nwuneli",
        company: "African Food Changemakers",
        role: "Founder",
        note: "Built a community that connects agrifood entrepreneurs with training, funding opportunities, and markets. It announced a wider accelerator model in 2026.",
        sourceUrl: "https://www.afchub.org/news/african-food-changemakers-afc-poised-to-become-a-continent-wide-agribusiness-accelerator",
        imageUrl: "/vs50/2026/ndidi-okonkwo-nwuneli.jpg",
        photoCredit: {
          author: "Sahelconsulting",
          sourceUrl: "https://commons.wikimedia.org/wiki/File:Ndidi_Nwuneli--0.jpg",
          license: "CC BY-SA 4.0",
          licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        },
      },
      {
        year: 2026,
        name: "Chioma Agwuegbo",
        company: "TechHerNG",
        role: "Founder",
        note: "Built a community that teaches women digital business skills. In 2026, TechHer brought its training to women traders in Asaba and Onitsha.",
        sourceUrl: "https://www.thisdaylive.com/2026/12/01/techher-takes-digital-business-training-to-women-traders-in-asaba-onitsha/",
      },
    ],
  },
]

/** The groups for one year, each with only that year's honorees. */
export function vs50CategoriesFor(year: number): Vs50Category[] {
  return vs50Categories
    .filter((category) => category.year === year)
    .map((category) => ({ ...category, honorees: category.honorees.filter((honoree) => honoree.year === year) }))
}
