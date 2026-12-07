/**
 * Plan cards: a swipeable, snapping row on phones (the next card peeks in),
 * becoming a normal grid from md up. Shared by the pricing tabs and the plan gates.
 */
export const PLAN_CARD_ROW =
  "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 md:pb-0 [&>*]:w-[85%] [&>*]:shrink-0 [&>*]:snap-start md:[&>*]:w-auto"
