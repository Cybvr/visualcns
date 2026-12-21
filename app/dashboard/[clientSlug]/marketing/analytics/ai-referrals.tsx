type Counts = { sessions: number; keyEvents: number }
type BreakdownRow = Counts & { label: string }

export type AiReferralData = Counts & { sources: BreakdownRow[]; landingPages: BreakdownRow[] }

function Breakdown({ title, rows }: { title: string; rows: BreakdownRow[] }) {
  return <table className="w-full table-fixed text-sm">
    <caption className="pb-2 text-left font-medium">{title}</caption>
    <thead className="text-muted-foreground">
      <tr>
        <th scope="col" className="text-left font-normal">{title === "Top sources" ? "Source" : "Page"}</th>
        <th scope="col" className="w-20 text-right font-normal">Sessions</th>
        <th scope="col" className="w-20 text-right font-normal">Key events</th>
      </tr>
    </thead>
    <tbody>
      {rows.map(({ label, sessions, keyEvents }) => <tr key={label} className="border-t">
        <th scope="row" className="break-all py-2 pr-2 text-left font-normal">{label}</th>
        <td className="text-right tabular-nums">{sessions.toLocaleString()}</td>
        <td className="text-right tabular-nums">{keyEvents.toLocaleString()}</td>
      </tr>)}
    </tbody>
  </table>
}

export function AiReferrals({ data }: { data: AiReferralData | null }) {
  return <section aria-label="AI referrals" className="space-y-4 rounded-xl border bg-card p-5">
    <div>
      <h2 className="text-base font-semibold">AI referrals</h2>
      <p className="text-sm text-muted-foreground">Sessions GA4 attributes to AI assistants and the key events recorded in those sessions.</p>
    </div>
    {!data ? <p role="status" className="text-sm text-muted-foreground">AI referral data is temporarily unavailable.</p> : <>
      <dl className="grid grid-cols-2 gap-4">
        <div><dt className="text-sm text-muted-foreground">Sessions</dt><dd className="text-xl font-semibold tabular-nums">{data.sessions.toLocaleString()}</dd></div>
        <div><dt className="text-sm text-muted-foreground">Key events</dt><dd className="text-xl font-semibold tabular-nums">{data.keyEvents.toLocaleString()}</dd></div>
      </dl>
      {data.sessions === 0 && data.keyEvents === 0 && <p className="text-sm text-muted-foreground">GA4 recorded no identifiable AI referrals for this date range.</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        {data.sources.length > 0 && <Breakdown title="Top sources" rows={data.sources} />}
        {data.landingPages.length > 0 && <Breakdown title="Top landing pages" rows={data.landingPages} />}
      </div>
    </>}
  </section>
}
