/** The Google Business Profile mark: a blue storefront with an awning and a white G. Drawn here because icon sets don't ship it. */
export function GoogleBusinessLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M3 10.5h18V20a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20v-9.5Z" fill="#4285F4" />
      <path d="M4.2 3h15.6l2.2 6.2a2.6 2.6 0 0 1-5 1 2.6 2.6 0 0 1-5 0 2.6 2.6 0 0 1-5 0 2.6 2.6 0 0 1-5-1L4.2 3Z" fill="#1967D2" />
      <path d="M9 3h6l.5 7.2a2.6 2.6 0 0 1-3.5 0 2.6 2.6 0 0 1-3.5 0L9 3Z" fill="#5E97F6" />
      <path d="M16.9 15.2h-2.4v1.2h1.1a1.5 1.5 0 1 1-.4-1.5l.9-.8a2.7 2.7 0 1 0 .8 1.9v-.8Z" fill="#fff" />
    </svg>
  )
}
