import path from "node:path"
import { Circle, Document, Font, Line, Link, Page, Path, Rect, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer"

import { POST_COLUMNS, type ReportAds, type ReportExtras, type ReportOverview, type ReportSocial } from "@/lib/report-extras"
import type { Mood, RecommendationKind } from "@/lib/sentiment"
import { SENTIMENT_COLORS } from "@/lib/sentiment-view"

type Row = { label: string; value: number }
export type WebsiteReportPdfData = {
  title: string
  site: string
  startDate: string
  endDate: string
  current: number[]
  previous: number[]
  daily: Row[]
  sources: Row[]
  pages: Row[]
  links: { dashboard: string; emailReports: string }
  /** The Overview, Ads and Social pages. Left out of saved reports, which only hold website numbers. */
  extras?: ReportExtras
}

// The preview sheet is 800px wide; the PDF uses the same layout scaled to fit A4.
const K = 595.28 / 800
const px = (n: number) => n * K

// Same colours as the app's light theme.
const BLUE = "#3f51f5"
const PRIMARY = "#3d61ff"
const PRIMARY_TINT = "#e6ebfe"
const PAGE_BG = "#f9fafe"
const TEXT = "#0a0a0a"
const MUTED = "#737373"
const BORDER = "#e5e5e5"
const MUTED_BG = "#f5f5f5"

const fontDir = path.join(process.cwd(), "lib/server/report-fonts")
Font.register({
  family: "DM Sans",
  fonts: [400, 500, 600, 700].map(fontWeight => ({ src: path.join(fontDir, `dm-sans-latin-${fontWeight}-normal.woff`), fontWeight })),
})
Font.register({ family: "Poppins", fonts: [{ src: path.join(fontDir, "poppins-latin-600-normal.woff"), fontWeight: 600 }] })
Font.registerHyphenationCallback(word => [word])

const styles = StyleSheet.create({
  page: { backgroundColor: PAGE_BG, color: TEXT, fontFamily: "DM Sans", fontSize: px(14), fontWeight: 500, paddingVertical: px(32), paddingHorizontal: px(32) },
  card: { backgroundColor: "#ffffff", borderRadius: px(12), borderWidth: 0.6, borderColor: "#eceef3", marginBottom: px(16) },
  body: { color: MUTED, fontSize: px(14), lineHeight: 1.6, fontWeight: 500, textDecoration: "none" },
  label: { color: MUTED, fontSize: px(16) },
  row: { flexDirection: "row", justifyContent: "space-between" },
  link: { color: MUTED, textDecoration: "none" },
})

const parse = (v: string) => { const [y, m, d] = v.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)) }
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })
function rangeText(start: string, end: string) {
  const a = parse(start), b = parse(end)
  if (start === end) return `${day(b)} ${b.getUTCFullYear()}`
  return a.getUTCFullYear() === b.getUTCFullYear() ? `${day(a)} – ${day(b)} ${b.getUTCFullYear()}` : `${day(a)} ${a.getUTCFullYear()} – ${day(b)} ${b.getUTCFullYear()}`
}
const shortDate = (v: string) => v.length === 8 ? day(new Date(Date.UTC(Number(v.slice(0, 4)), Number(v.slice(4, 6)) - 1, Number(v.slice(6, 8))))) : v
const number = (n?: number) => new Intl.NumberFormat("en-US").format(n || 0)
function change(now: number, before?: number) {
  if (!before) return "No earlier data"
  const pct = (now - before) / before * 100
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(0)}% vs previous period`
}

/** Lucide icons, drawn the same way as on screen. */
function Icon({ name, size = 16, color = TEXT, fill }: { name: string; size?: number; color?: string; fill?: string }) {
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" }
  const shapes: Record<string, React.ReactNode> = {
    traffic: <>{[[18, 10], [12, 4], [6, 14]].map(([x, y]) => <Line key={x} x1={x} x2={x} y1={20} y2={y} {...stroke} />)}</>,
    metrics: <><Path d="m12 14 4-4" {...stroke} /><Path d="M3.34 19a10 10 0 1 1 17.32 0" {...stroke} /></>,
    sources: <>{["m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z", "m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65", "m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"].map(d => <Path key={d} d={d} {...stroke} />)}</>,
    pages: <><Rect width={18} height={18} x={3} y={3} rx={2} {...stroke} /><Path d="M3 9h18" {...stroke} /></>,
    ads: <>{["m3 11 18-5v12L3 14v-3z","M11.6 16.8a3 3 0 1 1-5.8-1.6"].map(d => <Path key={d} d={d} {...stroke} />)}</>,
    mail: <><Rect width={20} height={16} x={2} y={4} rx={2} {...stroke} /><Path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" {...stroke} /></>,
    chevron: <Path d="m9 18 6-6-6-6" {...stroke} />,
    star: <Path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" {...stroke} fill={fill || "none"} />,
  }
  return <Svg width={px(size)} height={px(size)} viewBox="0 0 24 24">{shapes[name]}</Svg>
}

/** The VisualCNS mark from public/visualhqlogo.svg. */
const LOGO_PATHS = [
  "M425.631 207.066L351.265 250.002L425.631 292.938L500 250.002L425.631 207.066Z",
  "M380.634 125L337.7 199.372H423.563L466.507 125H380.634Z",
  "M423.563 300.629H337.7L380.634 375H466.507L423.563 300.629Z",
  "M375 380.635L300.629 337.7V423.564L375 466.507V380.635Z",
  "M300.629 162.302L375 119.366V33.4941L300.629 76.4371V162.302Z",
  "M292.938 74.3717L250.002 0L207.066 74.3717L250.002 148.736L292.938 74.3717Z",
  "M207.066 425.628L250.002 500L292.938 425.628L250.002 351.265L207.066 425.628Z",
  "M199.376 337.7L125.004 380.635V466.507L199.376 423.564V337.7Z",
  "M125.004 119.366L199.376 162.302V76.4371L125.004 33.4941V119.366Z",
  "M76.4334 199.372H162.298L119.362 125H33.4902L76.4334 199.372Z",
  "M119.362 375L162.298 300.629H76.4334L33.4902 375H119.362Z",
  "M74.3717 292.938L148.736 250.002L74.3717 207.066L0 250.002L74.3717 292.938Z",
]
function Brand() {
  return <View style={{ flexDirection: "row", alignItems: "center", gap: px(6) }}>
    <Svg width={px(28)} height={px(28)} viewBox="0 0 500 500">{LOGO_PATHS.map(d => <Path key={d} d={d} fill="#0E32FC" />)}</Svg>
    <Text style={{ fontFamily: "Poppins", fontWeight: 600, fontSize: px(23), letterSpacing: px(-0.8), color: TEXT }}>VisualCNS</Text>
  </View>
}

const SECTIONS = [
  { key: "traffic", label: "Traffic" },
  { key: "metrics", label: "Key metrics" },
  { key: "sources", label: "Sources" },
  { key: "pages", label: "Pages" },
]

/** With Overview, Ads or Social in the report, the links lead to each part instead of each website card. */
function sectionsOf({ extras, sources, pages }: WebsiteReportPdfData) {
  if (!extras?.overview && !extras?.ads && !extras?.social) return SECTIONS.filter(section => section.key === "sources" ? sources.length : section.key === "pages" ? pages.length : true).map(section => ({ ...section, icon: section.key }))
  return [
    ...(extras.overview ? [{ key: "overview", label: "Overview", icon: "metrics" }] : []),
    { key: "website", label: "Website", icon: "pages" },
    ...(extras.ads ? [{ key: "ads", label: "Ads", icon: "ads" }] : []),
    ...(extras.social ? [{ key: "social", label: "Social", icon: "sources" }] : []),
  ]
}

function Header({ report }: { report: WebsiteReportPdfData }) {
  return <View style={{ borderBottomWidth: 1, borderBottomColor: BORDER, paddingBottom: px(12), marginBottom: px(16) }}>
    <View style={[styles.row, { alignItems: "center" }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: px(16), flexShrink: 1 }}>
        <Brand />
        <View style={{ borderLeftWidth: 1, borderLeftColor: BORDER, paddingLeft: px(16), flexShrink: 1 }}>
          <Text style={{ fontSize: px(18), lineHeight: 1.33, fontWeight: 700 }}>{report.title}</Text>
          <Text style={styles.body}>{rangeText(report.startDate, report.endDate)}</Text>
        </View>
      </View>
      {report.site ? <Text style={[styles.body, { marginLeft: px(24) }]}>{report.site}</Text> : null}
    </View>
    <View style={[styles.row, { alignItems: "center", marginTop: px(12) }]}>
      <View style={{ flexDirection: "row", gap: px(8) }}>
        {sectionsOf(report).map(s => <Link key={s.key} src={`#${s.key}`} style={{ flexDirection: "row", alignItems: "center", gap: px(6), height: px(32), paddingHorizontal: px(8), textDecoration: "none", color: TEXT }}>
          <Icon name={s.icon} />
          <Text style={{ fontSize: px(14), fontWeight: 500, color: TEXT }}>{s.label}</Text>
        </Link>)}
      </View>
      <Link src={report.links.dashboard} style={{ flexDirection: "row", alignItems: "center", gap: px(4), textDecoration: "none" }}>
        <Text style={{ fontSize: px(13), fontWeight: 600, color: TEXT }}>View dashboard in Gaia</Text>
        <Icon name="chevron" />
      </Link>
    </View>
  </View>
}

function TrafficChart({ data, suffix = "", height = 224, gap = 24 }: { data: Row[]; suffix?: string; height?: number; gap?: number }) {
  // Matches the on-screen chart: 688px wide, 224px tall, same margins and scale. The Overview's is shorter, to fit its page.
  const width = 688, top = 24, side = 16, axis = height - 30
  const max = Math.max(4, Math.ceil(Math.max(...data.map(r => r.value)) * 1.15))
  const last = data.length - 1
  const x = (i: number) => last > 0 ? side + i * (width - side * 2) / last : side
  const y = (v: number) => top + (axis - top) * (1 - v / max)
  const line = data.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r.value).toFixed(1)}`).join(" ")
  const area = `${line} L${x(last).toFixed(1)},${axis} L${x(0).toFixed(1)},${axis} Z`
  const label = (left: number, baseline: number, text: string, end: boolean, style: { fontSize: number; fontWeight: 400 | 600; color: string }) => {
    const w = 140
    return <Text style={[{ position: "absolute", width: px(w), left: px(end ? left - w : left), top: px(baseline - 13), textAlign: end ? "right" : "left" }, style]}>{text}</Text>
  }
  const value = { fontSize: px(14), fontWeight: 600 as const, color: TEXT }
  const tick = { fontSize: px(13), fontWeight: 400 as const, color: MUTED }
  return <View style={{ marginTop: px(gap), width: px(width), height: px(height), position: "relative" }}>
    <Svg width={px(width)} height={px(height)} viewBox={`0 0 ${width} ${height}`}>
      {[0, 0.25, 0.5, 0.75].map(f => { const gy = top + (axis - top) * f; return <Line key={f} x1={side} x2={width - side} y1={gy} y2={gy} stroke={BORDER} strokeWidth={1} strokeDasharray="4 4" /> })}
      <Line x1={side} x2={width - side} y1={axis} y2={axis} stroke={BORDER} strokeWidth={1} />
      <Path d={area} fill={BLUE} fillOpacity={0.08} />
      <Path d={line} stroke={BLUE} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
      <Circle cx={x(0)} cy={y(data[0].value)} r={6} fill={last > 0 ? "#ffffff" : BLUE} stroke={BLUE} strokeWidth={2.5} />
      {last > 0 && <Circle cx={x(last)} cy={y(data[last].value)} r={6} fill={BLUE} stroke={BLUE} strokeWidth={2.5} />}
    </Svg>
    {last > 0
      ? <>
        {label(x(0) + 12, y(data[0].value) + 24, number(data[0].value) + suffix, false, value)}
        {label(x(last) - 6, y(data[last].value) - 14, number(data[last].value) + suffix, true, value)}
      </>
      : label(x(0) - 6, y(data[0].value) - 14, number(data[0].value) + suffix, false, value)}
    {label(x(0), axis + 22, shortDate(data[0].label), false, tick)}
    {last > 0 && label(x(last), axis + 22, shortDate(data[last].label), true, tick)}
  </View>
}

function VisitorsCard({ report }: { report: WebsiteReportPdfData }) {
  const visitors = report.current[0] || 0
  return <View id="traffic" style={[styles.card, { padding: px(24) }]} wrap={false}>
    <View style={[styles.row, { alignItems: "flex-start" }]}>
      <View>
        <Text style={styles.label}>Visitors</Text>
        <Text style={{ marginTop: px(4), fontSize: px(48), lineHeight: 1, fontWeight: 700, letterSpacing: px(-1.2) }}>{number(visitors)}</Text>
      </View>
      {report.previous[0] ? <Text style={{ backgroundColor: MUTED_BG, borderRadius: px(6), paddingHorizontal: px(12), paddingVertical: px(6), fontSize: px(14), color: MUTED }}>{change(visitors, report.previous[0])}</Text> : null}
    </View>
    {report.daily.length ? <TrafficChart data={report.daily} />
      : <Text style={{ paddingVertical: px(48), textAlign: "center", fontSize: px(14), color: MUTED }}>No visitor data for this period.</Text>}
  </View>
}

function StatCard({ title, value, note }: { title: string; value: number; note: string }) {
  return <View style={[styles.card, { flex: 1, padding: px(20), marginBottom: 0 }]}>
    <Text style={styles.label}>{title}</Text>
    <Text style={{ marginTop: px(8), fontSize: px(36), lineHeight: 1, fontWeight: 700 }}>{number(value)}</Text>
    <Text style={{ marginTop: px(8), fontSize: px(14), color: MUTED }}>{note}</Text>
  </View>
}

function ListCard({ id, title, unit, rows, bars, mono }: { id: string; title: string; unit: string; rows: Row[]; bars?: boolean; mono?: boolean }) {
  const max = Math.max(1, ...rows.map(r => r.value))
  const value = { fontSize: px(16), fontWeight: 600 as const, color: TEXT }
  const item = (row: Row, i: number) => bars
    ? <View key={i} wrap={false} style={{ marginTop: px(16) }}>
      <View style={[styles.row, { gap: px(16) }]}>
        <Text style={{ fontSize: px(16), color: TEXT, flexShrink: 1 }}>{row.label}</Text>
        <Text style={value}>{number(row.value)}</Text>
      </View>
      <View style={{ marginTop: px(8), height: px(8), borderRadius: px(4), backgroundColor: MUTED_BG }}>
        <View style={{ height: px(8), borderRadius: px(4), backgroundColor: BLUE, width: `${Math.max(1.2, row.value / max * 100)}%` }} />
      </View>
    </View>
    : <View key={i} wrap={false} style={[styles.row, { gap: px(16), marginTop: i ? 0 : px(8), paddingVertical: px(16), borderTopWidth: i ? 1 : 0, borderTopColor: BORDER, alignItems: "center" }]}>
      <Text style={mono ? { fontFamily: "Courier", fontSize: px(14), color: TEXT, flexShrink: 1 } : { fontSize: px(16), color: TEXT, flexShrink: 1 }}>{row.label}</Text>
      <Text style={value}>{number(row.value)}</Text>
    </View>
  return <View id={id} style={[styles.card, { padding: px(24) }]}>
    {/* The title stays on the same page as the first row. */}
    <View wrap={false}>
      <View style={[styles.row, { alignItems: "flex-end" }]}>
        <Text style={{ fontSize: px(20), fontWeight: 600 }}>{title}</Text>
        <Text style={{ fontSize: px(14), color: MUTED }}>{unit}</Text>
      </View>
      {rows.length ? item(rows[0], 0) : <Text style={{ paddingVertical: px(16), fontSize: px(14), color: MUTED }}>No data for this period.</Text>}
    </View>
    {rows.slice(1).map((row, i) => item(row, i + 1))}
  </View>
}

function SectionHeading({ id, title, period }: { id: string; title: string; period: string }) {
  return <View id={id} wrap={false} style={[styles.row, { alignItems: "flex-end", marginBottom: px(16) }]}>
    <Text style={{ fontSize: px(24), lineHeight: 1.2, fontWeight: 700 }}>{title}</Text>
    <Text style={{ fontSize: px(14), color: MUTED }}>{period}</Text>
  </View>
}

const TONES: Record<Mood, { color: string; backgroundColor: string }> = {
  positive: { color: PRIMARY, backgroundColor: PRIMARY_TINT },
  mixed: { color: TEXT, backgroundColor: MUTED_BG },
  negative: { color: "#dc2626", backgroundColor: "#fce9e9" },
}
const RECOMMENDATION_ICONS: Record<RecommendationKind, string> = { website: "pages", ads: "ads", social: "sources", email: "mail", reviews: "star" }

function OverviewCards({ overview }: { overview: ReportOverview }) {
  const boxPairs = overview.boxes.flatMap((_, i) => i % 2 ? [] : [overview.boxes.slice(i, i + 2)])
  return <>
    <View style={[styles.card, { paddingHorizontal: px(24), paddingVertical: px(16), marginBottom: px(12) }]} wrap={false}>
      <View style={[styles.row, { alignItems: "center" }]}>
        <Text style={{ fontSize: px(18), fontWeight: 600 }}>Summary</Text>
        <Text style={[{ borderRadius: px(6), paddingHorizontal: px(10), paddingVertical: px(4), fontSize: px(14) }, TONES[overview.tone]]}>{overview.mood}</Text>
      </View>
      {overview.summary.map((paragraph, i) => <Text key={i} style={{ marginTop: px(8), fontSize: px(15), lineHeight: 1.45 }}>{paragraph}</Text>)}
      {overview.basis ? <Text style={{ marginTop: px(8), fontSize: px(14), color: MUTED }}>{overview.basis}</Text> : null}
      {overview.bar.length ? <>
        <View style={{ flexDirection: "row", gap: px(3), marginTop: px(12), height: px(14) }}>
          {overview.bar.map(part => <View key={part.sentiment} style={{ flexGrow: part.size, flexBasis: 0, borderRadius: px(3), backgroundColor: SENTIMENT_COLORS[part.sentiment] }} />)}
        </View>
        <View style={{ flexDirection: "row", gap: px(20), marginTop: px(8) }}>
          {overview.bar.map(part => <View key={part.sentiment} style={{ flexDirection: "row", alignItems: "center", gap: px(6) }}>
            <View style={{ width: px(10), height: px(10), borderRadius: px(3), backgroundColor: SENTIMENT_COLORS[part.sentiment] }} />
            <Text style={{ fontSize: px(14) }}><Text style={{ fontWeight: 700 }}>{part.value}</Text> {part.label}</Text>
          </View>)}
        </View>
      </> : null}
    </View>
    {overview.chart && overview.chart.points.length > 1 ? <View style={[styles.card, { paddingHorizontal: px(24), paddingVertical: px(16), marginBottom: px(12) }]} wrap={false}>
      <View style={[styles.row, { alignItems: "flex-end" }]}>
        <Text style={{ fontSize: px(18), fontWeight: 600 }}>{overview.chart.title}</Text>
        <Text style={{ fontSize: px(14), color: MUTED }}>{overview.chart.note}</Text>
      </View>
      <TrafficChart data={overview.chart.points} suffix={overview.chart.suffix} height={128} gap={0} />
    </View> : null}
    {boxPairs.map((pair, i) => <View key={i} wrap={false} style={{ flexDirection: "row", gap: px(12), marginBottom: px(12) }}>
      {pair.map(box => {
        const most = Math.max(1, ...box.rows.map(row => row.size))
        return <View key={box.title} style={[styles.card, { flex: 1, paddingHorizontal: px(20), paddingVertical: px(14), marginBottom: 0 }]}>
          <Text style={{ fontSize: px(18), fontWeight: 600 }}>{box.title}</Text>
          {box.rows.map(row => <View key={row.label} style={{ flexDirection: "row", alignItems: "center", gap: px(12), marginTop: px(8) }}>
            <Text style={{ flex: 1, fontSize: px(14) }}>{row.label}</Text>
            <View style={{ width: px(90), height: px(8), borderRadius: px(4), backgroundColor: MUTED_BG }}>
              <View style={{ width: `${Math.max(4, row.size / most * 100)}%`, height: px(8), borderRadius: px(4), backgroundColor: SENTIMENT_COLORS[box.sentiment] }} />
            </View>
            <Text style={{ width: px(56), textAlign: "right", fontSize: px(14), fontWeight: 600 }}>{row.value}</Text>
          </View>)}
        </View>
      })}
    </View>)}
    {overview.recommendations.length ? <View style={[styles.card, { paddingHorizontal: px(24), paddingTop: px(16), paddingBottom: px(4), marginBottom: 0 }]} wrap={false}>
      <Text style={{ fontSize: px(18), fontWeight: 600, marginBottom: px(10) }}>Recommendations</Text>
      {overview.recommendations.map(item => <View key={item.kind} style={{ flexDirection: "row", alignItems: "center", gap: px(12), paddingVertical: px(9), borderTopWidth: 1, borderTopColor: BORDER }}>
        <Icon name={RECOMMENDATION_ICONS[item.kind]} size={18} color={MUTED} />
        <Text style={{ flex: 1, fontSize: px(15) }}>{item.text}</Text>
        <Text style={{ maxWidth: "40%", textAlign: "right", fontSize: px(14), color: MUTED }}>{item.reason}</Text>
      </View>)}
    </View> : null}
  </>
}

function PostsCard({ posts }: { posts: ReportSocial["posts"] }) {
  const cell = { width: px(84), textAlign: "right" as const, fontSize: px(14) }
  const item = (post: ReportSocial["posts"][number], i: number) => <View key={i} wrap={false} style={{ flexDirection: "row", alignItems: "center", paddingVertical: px(12), borderTopWidth: 1, borderTopColor: BORDER }}>
    <Text style={{ flex: 1, fontSize: px(14), paddingRight: px(12) }}>{post.title}</Text>
    {post.values.map((value, n) => <Text key={n} style={[cell, { fontWeight: 600 }]}>{number(value)}</Text>)}
  </View>
  return <View style={[styles.card, { padding: px(24) }]}>
    {/* The headings stay on the same page as the first post. */}
    <View wrap={false}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", marginBottom: px(12) }}>
        <Text style={{ flex: 1, fontSize: px(20), fontWeight: 600 }}>Recent posts</Text>
        {POST_COLUMNS.map(column => <Text key={column} style={[cell, { color: MUTED }]}>{column}</Text>)}
      </View>
      {item(posts[0], 0)}
    </View>
    {posts.slice(1).map((post, i) => item(post, i + 1))}
  </View>
}

function SocialCards({ social }: { social: ReportSocial }) {
  const pairs = social.cards.flatMap((_, i) => i % 2 ? [] : [social.cards.slice(i, i + 2)])
  return <>
    {pairs.map((pair, i) => <View key={i} wrap={false} style={{ flexDirection: "row", gap: px(12), marginBottom: px(16) }}>
      {pair.map((card, n) => <View key={n} style={[styles.card, { flex: 1, padding: px(20), marginBottom: 0 }]}>
        <Text style={{ fontSize: px(18), fontWeight: 600 }}>{card.title}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {card.stats.map(stat => <View key={stat.label} style={{ width: "50%", marginTop: px(14), paddingRight: px(8) }}>
            <Text style={{ fontSize: px(14), color: MUTED }}>{stat.label}</Text>
            <Text style={{ marginTop: px(2), fontSize: px(22), lineHeight: 1.2, fontWeight: 700 }}>{stat.value}</Text>
          </View>)}
        </View>
      </View>)}
    </View>)}
    {social.posts.length ? <PostsCard posts={social.posts} /> : null}
  </>
}

const META_PATH = "M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z"

/** The Ads tab's bars: what was spent each day. */
function SpendChart({ daily }: { daily: ReportAds["numbers"]["daily"] }) {
  const width = 688, height = 192, top = 4, axis = 166
  const max = Math.max(...daily.map(d => d.spend)) || 1
  const slot = width / daily.length
  const bar = slot * 0.7
  const tick = { position: "absolute" as const, top: px(axis + 6), fontSize: px(13), fontWeight: 400 as const, color: MUTED }
  return <View style={{ marginTop: px(24), width: px(width), height: px(height), position: "relative" }}>
    <Svg width={px(width)} height={px(height)} viewBox={`0 0 ${width} ${height}`}>
      {[0, 0.25, 0.5, 0.75].map(f => { const y = top + (axis - top) * f; return <Line key={f} x1={0} x2={width} y1={y} y2={y} stroke={BORDER} strokeWidth={1} strokeDasharray="4 4" /> })}
      {daily.map((d, i) => {
        const h = d.spend / max * (axis - top)
        return h > 0 ? <Rect key={d.date} x={i * slot + (slot - bar) / 2} y={axis - h} width={bar} height={h} fill={BLUE} /> : null
      })}
      <Line x1={0} x2={width} y1={axis} y2={axis} stroke={BORDER} strokeWidth={1} />
    </Svg>
    <Text style={[tick, { left: 0 }]}>{day(parse(daily[0].date))}</Text>
    {daily.length > 1 && <Text style={[tick, { right: 0 }]}>{day(parse(daily[daily.length - 1].date))}</Text>}
  </View>
}

function AdsCards({ ads: { brand, numbers } }: { ads: ReportAds }) {
  // The PDF's font has no sign for some currencies, such as the naira, so those show their letters.
  const money = (value: number) => {
    const digits = value > 0 && value < 10 ? 2 : 0
    const format = (currencyDisplay: "narrowSymbol" | "code") => new Intl.NumberFormat("en-US", { style: "currency", currency: numbers.currency, currencyDisplay, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value).replace(/\s/g, " ")
    if (!numbers.currency) return number(Math.round(value))
    const signed = format("narrowSymbol")
    return /^[\u0020-\u00ff\u20ac]+$/.test(signed) ? signed : format("code")
  }
  const stats = [
    { label: "Times seen", value: number(numbers.impressions) },
    { label: "Clicks", value: number(numbers.clicks) },
    { label: "Cost per click", value: numbers.clicks ? money(numbers.spend / numbers.clicks) : "—" },
    { label: "Results", value: number(numbers.conversions) },
  ]
  return <>
    <View style={{ flexDirection: "row", alignItems: "center", gap: px(8), marginBottom: px(16) }}>
      <Svg width={px(20)} height={px(20)} viewBox="0 0 24 24"><Path d={META_PATH} fill="#0866FF" /></Svg>
      <Text style={{ fontSize: px(18), fontWeight: 600 }}>{brand}</Text>
    </View>
    <View style={[styles.card, { padding: px(24), marginBottom: px(12) }]} wrap={false}>
      <Text style={styles.label}>Spent</Text>
      <Text style={{ marginTop: px(4), fontSize: px(48), lineHeight: 1, fontWeight: 700, letterSpacing: px(-1.2) }}>{money(numbers.spend)}</Text>
      {numbers.period > 30 ? <Text style={{ marginTop: px(12), fontSize: px(14), color: MUTED }}>No ads ran in the last 30 days</Text> : null}
      {numbers.daily.length ? <SpendChart daily={numbers.daily} /> : null}
    </View>
    <View style={{ flexDirection: "row", gap: px(12), marginBottom: px(16) }} wrap={false}>
      {stats.map(stat => <View key={stat.label} style={[styles.card, { flex: 1, padding: px(20), marginBottom: 0 }]}>
        <Text style={{ fontSize: px(14), color: MUTED }}>{stat.label}</Text>
        <Text style={{ marginTop: px(8), fontSize: px(24), lineHeight: 1, fontWeight: 700 }}>{stat.value}</Text>
      </View>)}
    </View>
  </>
}

function WebsiteReportPdf({ report }: { report: WebsiteReportPdfData }) {
  const [visitors = 0, views = 0, events = 0] = report.current
  const { overview, ads, social } = report.extras ?? { overview: null, ads: null, social: null }
  const website = <>
      <VisitorsCard report={report} />
      <View id="metrics" style={{ flexDirection: "row", gap: px(12), marginBottom: px(16) }} wrap={false}>
        <StatCard title="Page views" value={views} note={visitors ? `${(views / visitors).toFixed(1)} per visitor` : "No visitors"} />
        {events
          ? <StatCard title="Key events" value={events} note={change(events, report.previous[2])} />
          : null}
      </View>
      {report.sources.length ? <ListCard id="sources" title="Sources" unit="Sessions" rows={report.sources} bars /> : null}
      {report.pages.length ? <ListCard id="pages" title="Pages" unit="Views" rows={report.pages} mono /> : null}
  </>
  const footer = <>
      <View wrap={false} style={{ flexDirection: "row", alignItems: "center", gap: px(16), backgroundColor: PRIMARY_TINT, borderRadius: px(12), paddingHorizontal: px(16), paddingVertical: px(12), marginBottom: px(16) }}>
        <Icon name="star" size={20} color={PRIMARY} fill={PRIMARY} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: px(12), lineHeight: 1.33, fontWeight: 600, color: TEXT }}>Get monthly analytics by email</Text>
          <Text style={styles.body}>See key trends and performance in one summary.</Text>
        </View>
        <Link src={report.links.emailReports} style={{ backgroundColor: PRIMARY, borderRadius: px(18), paddingHorizontal: px(16), paddingVertical: px(9), fontSize: px(14), fontWeight: 500, color: "#ffffff", textDecoration: "none" }}>Set up email reports</Link>
      </View>

      <View wrap={false} style={{ flexDirection: "row", justifyContent: "center", gap: px(32), borderTopWidth: 1, borderTopColor: BORDER, paddingVertical: px(16) }}>
        <Link src={report.links.dashboard} style={styles.body}>View dashboard</Link>
        <Link src="https://visualcns.com" style={styles.body}>visualcns.com</Link>
        <Link src="https://visualcns.com/privacy" style={styles.body}>Privacy Policy</Link>
      </View>
  </>
  // Each part starts on its own page and runs onto the next when it's long.
  return <Document title={report.title} author="VisualCNS">
    {overview && <Page size="A4" style={[styles.page, { paddingBottom: px(14) }]}>
      <Header report={report} />
      <SectionHeading id="overview" title="Overview" period={overview.period} />
      <OverviewCards overview={overview} />
    </Page>}
    <Page size="A4" style={styles.page}>
      {!overview && <Header report={report} />}
      {(overview || ads || social) && <SectionHeading id="website" title="Website" period={rangeText(report.startDate, report.endDate)} />}
      {website}
      {!ads && !social && footer}
    </Page>
    {ads && <Page size="A4" style={styles.page}>
      <SectionHeading id="ads" title="Ads" period={`Last ${ads.numbers.period} days`} />
      <AdsCards ads={ads} />
      {!social && footer}
    </Page>}
    {social && <Page size="A4" style={styles.page}>
      <SectionHeading id="social" title="Social" period={social.period} />
      <SocialCards social={social} />
      {footer}
    </Page>}
  </Document>
}

export function renderWebsiteReportPdf(report: WebsiteReportPdfData) {
  return renderToBuffer(<WebsiteReportPdf report={report} />)
}
