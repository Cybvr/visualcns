"use client"

import { useRef, useState, type KeyboardEvent } from "react"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import styles from "./page.module.css"

const tabs = [
  { label: "More reviews", title: "Get the review before they get home.", text: "After the job, your customer can scan their code and leave an honest review.", image: "plumber" },
  { label: "More new customers", title: "Make it easy for customers to recommend you.", text: "A customer can share your business with someone who asks about it. Their code lets you see who sent the new customer.", image: "party" },
  { label: "More repeat customers", title: "Remind them before they book somewhere else.", text: "Customers who agree to texts get a reminder when they’re likely to need your business again.", image: "salon" },
  { label: "Know who sent them", title: "See which customer sent the new one.", text: "When a new customer comes through a referral, Ovenbuns shows you who sent them.", image: "garage" },
] as const

function Bun({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 42 42" fill="none" aria-hidden="true"><path d="M6 26c0-9 6-16 15-16s15 7 15 16v5H6v-5Z" fill="#E6EEFC" stroke="#1D4ED8" strokeWidth="2.5"/><path d="M14 20l2-4m5 3 1-5m5 7 2-4M7 32h28" stroke="#1D4ED8" strokeWidth="2.5" strokeLinecap="round"/></svg>
}

function Art({ type }: { type: string }) {
  if (type === "salon") return <div className={styles.phoneScene}><div className={styles.phone}><div className={styles.phoneTop}>MESSAGES <span>•••</span></div><div className={styles.messageBubble}>Hi [CUSTOMER NAME], it may be time to book your next appointment. Book here: [BOOKING LINK]</div><div className={styles.phoneInput}>Text message <span>↑</span></div></div><div className={styles.sceneCaption}>A reminder from [SALON NAME]</div></div>
  if (type === "garage") return <div className={styles.bookingScene}><div className={styles.booking}><div className={styles.bookingTop}><span>NEW BOOKING</span><span>↗</span></div><div className={styles.bookingIcon}>✓</div><h3>[BOOKING DETAILS]</h3><div className={styles.bookingRow}><span>Customer</span><strong>[CUSTOMER NAME]</strong></div><div className={styles.bookingRow}><span>Sent by</span><strong>[REFERRER NAME]</strong></div></div><div className={styles.sceneCaption}>A booking at [GARAGE NAME]</div></div>
  return <svg className={styles.sceneSvg} viewBox="0 0 600 440" role="img" aria-label={type === "plumber" ? "A plumber at a doorway while a customer scans a card" : "A guest holding a card beside a cake box at a party"}>
    <rect width="600" height="440" fill="#E6EEFC" />
    {type === "plumber" ? <g stroke="#12275C" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M75 391h450M120 391V76h205v315M139 391V96h165v295" fill="none"/><circle cx="278" cy="245" r="4" fill="#12275C"/>
      <circle cx="201" cy="175" r="30" fill="#fff"/><path d="M171 169c0-26 59-29 60 0M176 209c14-12 40-12 53 1l19 73-22 16-3 92h-55l-4-93-20-13 17-64c3-5 8-10 15-12Z" fill="#fff"/><path d="M170 267h58M195 297v94M146 281l-22 42m112-56 43 15" fill="none"/><path d="M104 325h57v49h-57zM119 325v-12h27v12" fill="#1D4ED8" stroke="#12275C"/>
      <circle cx="415" cy="180" r="30" fill="#fff"/><path d="M386 174c1-23 51-36 60 0M389 216c15-12 42-12 54 2l17 69-19 14-4 90h-50l-5-88-22-16 16-63c3-4 8-7 13-8Z" fill="#fff"/><path d="M410 301v90m-34-120-45 16m112-17 18 30" fill="none"/><rect x="306" y="260" width="45" height="31" rx="3" fill="#fff"/><path d="M314 267h8v8h-8zm15 0h8v8h-8zm-15 13h8m7 0h8" fill="none"/><rect x="351" y="244" width="25" height="43" rx="4" fill="#1D4ED8"/><path d="M357 252h13" stroke="#fff"/>
    </g> : <g stroke="#12275C" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 371h480M88 371l17-100h310l18 100" fill="none"/><path d="M147 271v-88l96-37 96 37v88Z" fill="#fff"/><path d="m147 183 96 37 96-37M243 220v51" fill="none"/><path d="M205 182v-31h76v31M216 151v-18h54v18M229 133v-13m14 13v-17m14 17v-13" fill="#fff"/><path d="M229 115v-4m14 0v-4m14 8v-4" stroke="#1D4ED8"/>
      <circle cx="454" cy="135" r="31" fill="#fff"/><path d="M425 129c4-29 54-32 62 2M425 173c15-12 43-12 58 3l20 74-18 17-7 104h-54l-4-102-21-15 12-68c2-5 7-10 14-13Z" fill="#fff"/><path d="M451 268v103m-31-137-49 15m109-16 30 22" fill="none"/><rect x="342" y="227" width="49" height="32" rx="3" fill="#fff" transform="rotate(-12 342 227)"/><path d="m351 233 8-2 2 8-8 2zm15-3 8-2 2 8-8 2z" fill="none"/><path d="M119 91l10 7m30-28 4 12m201-6-8 10m42 16-13 2" stroke="#1D4ED8"/>
    </g>}
  </svg>
}

function SoftwarePreview() {
  return <div className={styles.softwarePreview} aria-label="Ovenbuns software dashboard preview"><div className={styles.previewBar}><Bun className={styles.previewBun} /><strong>ovenbuns</strong><span>YOUR BUSINESS</span></div><div className={styles.previewBody}><span>OVERVIEW</span><h2>Your customers</h2><p>See what happens after a customer recommends your business.</p><div className={styles.previewItem}><span>New customer</span><strong>[CUSTOMER NAME]</strong></div><div className={styles.previewItem}><span>Recommended by</span><strong>[REFERRER NAME]</strong></div><div className={styles.previewItem}><span>Next reminder</span><strong>[REMINDER DATE]</strong></div></div></div>
}
export default function DistributionPage() {
  const [active, setActive] = useState(0)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const handleKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % tabs.length
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + tabs.length) % tabs.length
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = tabs.length - 1
    else return
    event.preventDefault()
    setActive(next)
    tabRefs.current[next]?.focus()
  }
  return <main className={styles.page} id="top">
    <div className={styles.wrap}>
      <header className={styles.header}><a className={styles.brand} href="#top"><Bun className={styles.bun} />ovenbuns<span>.</span></a><a className={styles.headerLink} href="#questions">Questions</a></header>
      <section className={styles.hero}><div><div className={styles.eyebrow}>FOR SMALL LOCAL BUSINESSES</div><h1>Software that helps your customers bring you more business.</h1><p>Ovenbuns is software for small businesses. It helps you ask customers for reviews and recommendations after the work is done.</p><a className={styles.primary} href="#sign-up">Sign up <ArrowUpRight size={18} /></a><div className={styles.heroNote}><span /> Built for small local businesses.</div></div><SoftwarePreview /></section>
    </div>
    <section className={styles.benefits} id="how-it-works"><div className={styles.inner}><div className={styles.sectionHeader}><div><span className={styles.eyebrow}>HOW OVENBUNS WORKS</span><h2>Follow up after the work is done.</h2></div><p>Ovenbuns gives you a way to ask customers for a review or referral. You can see who sent a new customer and send reminders to customers who agree to texts.</p></div><div className={styles.tabList} role="tablist" aria-label="What Ovenbuns helps you do">{tabs.map((tab, index) => <button key={tab.label} ref={(element) => { tabRefs.current[index] = element }} id={`tab-${index}`} role="tab" type="button" aria-selected={active === index} aria-controls={`panel-${index}`} tabIndex={active === index ? 0 : -1} onClick={() => setActive(index)} onKeyDown={(event) => handleKey(event, index)}>{tab.label}</button>)}</div>{tabs.map((tab, index) => <div key={tab.label} id={`panel-${index}`} role="tabpanel" aria-labelledby={`tab-${index}`} hidden={active !== index} className={styles.panel}><div className={styles.panelCopy}><span className={styles.panelLabel}>0{index + 1} / {tab.label.toUpperCase()}</span><h3>{tab.title}</h3><p>{tab.text}</p></div><div className={styles.panelArt}><Art type={tab.image} /></div></div>)}</div></section>
    <section className={styles.questions} id="questions"><div className={styles.inner}><div className={styles.questionHead}><span className={styles.eyebrow}>QUESTIONS</span><h2>What you might want to know.</h2></div><div className={styles.faq}><details><summary>How much does Ovenbuns cost?<span>+</span></summary><p>[PRICE]</p></details><details><summary>How do I give customers their code?<span>+</span></summary><p>[HOW CUSTOMERS RECEIVE THEIR CODE]</p></details><details><summary>How do customers agree to texts?<span>+</span></summary><p>[HOW CUSTOMERS AGREE TO TEXTS]</p></details><details><summary>What happens if a customer leaves a bad review?<span>+</span></summary><p>[WHAT HAPPENS WITH A BAD REVIEW]</p></details></div></div></section>
    <section className={styles.signup} id="sign-up"><div className={styles.signupInner}><div><span className={styles.eyebrow}>GET STARTED</span><h2>Sign up for Ovenbuns.</h2><p>Enter your email address to start creating your account.</p></div><form action="/signup" method="get" className={styles.form}><label htmlFor="email">Email address</label><div className={styles.formRow}><input id="email" name="email" type="email" placeholder="you@yourbusiness.com" required autoComplete="email" /><button type="submit">Sign up <ArrowRight size={18} /></button></div></form></div></section>
    <footer className={styles.footer}><a className={styles.brand} href="#top"><Bun className={styles.bun} />ovenbuns<span>.</span></a><a href="#top">Back to top ↑</a></footer>
  </main>
}
