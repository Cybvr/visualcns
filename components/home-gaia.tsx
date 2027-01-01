"use client"

import { useCarouselDrag } from "@/hooks/use-carousel-drag"

import { useState } from "react"

const stories = [
  {
    time: "8 am", business: "Bakery", prompt: "We’re closed on Friday.",
    reply: "Is it just this Friday? I can write a short notice so nobody makes a wasted trip.",
    choice: "Yes, just Friday", result: "We’re taking Friday off and will be back on Saturday with fresh bread from 8 am.",
  },
  {
    time: "Noon", business: "Salon", prompt: "Amaka loved the new braids.",
    reply: "Want a short message asking for a Google review?",
    choice: "Write it for me", result: "Hi Amaka, thanks for coming in today. If you have a minute, we’d love an honest review on Google.",
  },
  {
    time: "3 pm", business: "Restaurant", prompt: "Someone waited 40 minutes for lunch.",
    reply: "I’d start with an apology: “I’m sorry you waited 40 minutes for lunch. Thank you for telling us.” Want to invite them to follow up?",
    choice: "Add a personal invitation", result: "I’m sorry you waited 40 minutes for lunch. Thank you for telling us. Please ask for Tolu when you call so we can make it right.",
  },
  {
    time: "5 pm", business: "Boutique", prompt: "New linen shirts. ₦25,000 each.",
    reply: "I can write a caption for the photo. How should people order?",
    choice: "Message us to order", result: "New linen shirts are in at ₦25,000 each. Send us your size and we’ll check what’s available.",
  },
  {
    time: "Sunday", business: "Accounting firm", prompt: "How did we do this week?",
    reply: "You had 12 enquiries: 7 from Google, 3 from Instagram and 2 from referrals. Want to see what people asked for most?",
    choice: "Yes", result: "Five people asked what monthly bookkeeping costs. Put a starting price on your website so they know before they call.",
  },
]

export function GaiaStories() {
  const drag = useCarouselDrag()
  const [index, setIndex] = useState(0)
  const [answered, setAnswered] = useState(false)
  const story = stories[index]
  return (
    <section id="try-gaia" className="mx-auto max-w-[70rem] scroll-mt-20 px-4 py-16 sm:px-8 md:px-20 md:py-24">
      <h2>Daily tasks you can hand off to Gaia</h2>
      <p className="mt-3 text-muted-foreground">From quick enquiry replies and review requests to weekly summaries—tell Gaia what happened and edit the draft before using it.</p>
      <div className="mt-8 grid items-center gap-5 md:grid-cols-[2fr_3fr] md:gap-10">
        <div {...drag} className="max-md:select-none max-md:cursor-grab max-md:active:cursor-grabbing flex gap-2 overflow-x-auto pb-2 md:flex-col" aria-label="Example conversations" role="group">
          {stories.map(({prompt, time, business}, i) => (
            <button key={time} aria-pressed={index === i} onClick={() => { setIndex(i); setAnswered(false) }}
              className="shrink-0 rounded-2xl border border-transparent px-4 py-3 text-left hover:bg-card aria-pressed:border-primary/25 aria-pressed:bg-primary/5 aria-pressed:text-primary">
              <span className="block text-sm">{time} · {business}</span>
              <span className="hidden font-semibold md:block">{prompt}</span>
            </button>
          ))}
        </div>
        <div className="overflow-hidden rounded-3xl border bg-card shadow-sm">
          <div
            className="flex h-72 items-end gap-3 bg-slate-800 bg-cover px-5 pb-4 text-white sm:h-80 sm:px-8"
            style={{
              backgroundImage: `linear-gradient(transparent 55%, rgb(0 0 0 / 80%)), url("/images/home/story-${story.business.split(" ")[0].toLowerCase()}.jpg")`,
              backgroundPosition: "center 25%",
            }}
          >
            <span className="size-11 rounded-full bg-orange-100 bg-[url('/gaia-marketing-phone.png')] bg-[length:135%] bg-top" />
            <h3 className="self-end pb-2">Gaia</h3>
          </div>
          <div className="px-5 pb-5 sm:px-8 sm:pb-8">
            <div aria-live="polite" className="my-5 flex flex-col gap-4">
              <p className="max-w-[90%] self-end rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground">{story.prompt}</p>
              <p className="max-w-[92%] rounded-2xl rounded-bl-sm bg-muted px-4 py-3">{story.reply}</p>
              {answered && <>
                <p className="self-end rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground">{story.choice}</p>
                <p className="rounded-2xl rounded-bl-sm bg-muted px-4 py-3">{story.result}</p>
              </>}
            </div>
            <button className="rounded-2xl border border-primary/30 px-4 py-2 text-primary hover:bg-primary/5" onClick={() => setAnswered(!answered)}>
              {answered ? "Start again" : story.choice}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
