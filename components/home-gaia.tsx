"use client"

import { useState } from "react"

const stories = [
  {
    time: "8 am", business: "Bakery", prompt: "We’re closed on Friday.",
    reply: "Is it just this Friday? I can prepare a notice so nobody makes a wasted trip.",
    choice: "Yes, just Friday", result: "Here’s a notice for your customers. “We’re taking Friday off. We’ll be back on Saturday with fresh bread from 8 am.”",
  },
  {
    time: "Noon", business: "Salon", prompt: "Amaka loved the new braids.",
    reply: "Would you like a short review request for customers who agreed to hear from you after their appointment?",
    choice: "Write it for me", result: "Hi Amaka, thanks for coming in today! How was your visit? If you have a minute, we’d love an honest review on Google.",
  },
  {
    time: "3 pm", business: "Restaurant", prompt: "Someone waited 40 minutes.",
    reply: "I’d start with an apology. “I’m sorry you waited 40 minutes for lunch. Thank you for telling us.” Would you like to invite them to follow up?",
    choice: "Add a personal invitation", result: "I’m sorry you waited 40 minutes for lunch. Thank you for telling us. Please ask for Tolu when you call. I’d like to hear what happened and make it right.",
  },
  {
    time: "5 pm", business: "Boutique", prompt: "New linen shirts. ₦25,000 each.",
    reply: "I can write a caption for your photo. What should people do if they want one?",
    choice: "Message us to order", result: "Just in time for the weekend. Our new linen shirts are here for ₦25,000 each. Send us your size and we’ll check what’s available.",
  },
  {
    time: "Sunday", business: "Bakery", prompt: "How did we do this week?",
    reply: "You had 12 enquiries. Seven came from Google, three from Instagram and two from referrals. Want to know what people asked for?",
    choice: "What was most popular?", result: "Five people asked about Saturday cake orders. I’d put your order deadline beside the cake photos so customers know when to book.",
  },
]

export function GaiaStories() {
  const [index, setIndex] = useState(0)
  const [answered, setAnswered] = useState(false)
  const story = stories[index]
  return (
    <section id="try-gaia" className="mx-auto max-w-5xl scroll-mt-20 px-4 py-16 sm:px-8 md:py-24">
      <h2 className="text-center">What Gaia does while you’re working</h2>
      <p className="mt-3 text-center text-muted-foreground">Pick a moment from an ordinary day and try the conversation.</p>
      <div className="mt-8 grid items-center gap-5 md:grid-cols-[2fr_3fr] md:gap-10">
        <div className="flex gap-2 overflow-x-auto pb-2 md:flex-col" aria-label="Example conversations" role="group">
          {stories.map(({prompt, time, business}, i) => (
            <button key={time} aria-pressed={index === i} onClick={() => { setIndex(i); setAnswered(false) }}
              className="shrink-0 rounded-2xl border border-transparent px-4 py-3 text-left hover:bg-card aria-pressed:border-primary/25 aria-pressed:bg-primary/5 aria-pressed:text-primary">
              <span className="block text-sm">{time} · {business}</span>
              <span className="hidden font-semibold md:block">{prompt}</span>
            </button>
          ))}
        </div>
        <div className="rounded-3xl border bg-card p-5 shadow-sm sm:p-8">
          <div className="flex items-center gap-3 border-b pb-4">
            <span className="size-11 rounded-full bg-orange-100 bg-[url('/gaia-marketing-phone.png')] bg-[length:135%] bg-top" />
            <div><h3>Gaia</h3><p className="text-sm text-muted-foreground">Interactive demo · Nothing gets sent</p></div>
          </div>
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
    </section>
  )
}
