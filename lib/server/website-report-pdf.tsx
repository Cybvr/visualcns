import { Circle, Document, Link, Page, Path, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer"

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
}

const BLUE = "#3f51f5"
const TEXT = "#17202a"
const MUTED = "#667085"
const BORDER = "#e4e7ec"
const TILE = "#f5f6f8"

const styles = StyleSheet.create({
  page: { backgroundColor: "#ffffff", color: TEXT, fontFamily: "Helvetica", fontSize: 10, padding: 36 },
  header: { borderBottomColor: BORDER, borderBottomWidth: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingBottom: 14, marginBottom: 14 },
  brand: { fontSize: 9, color: MUTED, marginBottom: 4 },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  muted: { color: MUTED },
  link: { color: BLUE, textDecoration: "none" },
  card: { borderColor: BORDER, borderWidth: 1, borderRadius: 8, padding: 14, marginBottom: 10 },
  cardTitle: { fontSize: 13, fontFamily: "Helvetica-Bold" },
  big: { fontSize: 30, fontFamily: "Helvetica-Bold", marginTop: 4 },
  medium: { fontSize: 22, fontFamily: "Helvetica-Bold", marginTop: 4 },
  pill: { backgroundColor: TILE, borderRadius: 4, color: MUTED, fontSize: 9, paddingHorizontal: 8, paddingVertical: 4 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  listRow: { paddingVertical: 6, borderBottomColor: BORDER, borderBottomWidth: 1 },
  footer: { borderTopColor: BORDER, borderTopWidth: 1, flexDirection: "row", justifyContent: "center", gap: 24, paddingTop: 10, marginTop: 4 },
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

function TrafficChart({ data }: { data: Row[] }) {
  const width = 490, height = 120, pad = 8
  const max = Math.max(4, Math.ceil(Math.max(...data.map(r => r.value)) * 1.15))
  const x = (i: number) => data.length > 1 ? pad + i * (width - pad * 2) / (data.length - 1) : width / 2
  const y = (v: number) => height - v / max * (height - pad)
  const line = data.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r.value).toFixed(1)}`).join(" ")
  const area = `${line} L${x(data.length - 1).toFixed(1)},${height} L${x(0).toFixed(1)},${height} Z`
  const last = data.length - 1
  return <View>
    <Svg width={width} height={height}>
      {[0.25, 0.5, 0.75].map(f => <Path key={f} d={`M0,${(height * f).toFixed(1)} L${width},${(height * f).toFixed(1)}`} stroke={BORDER} strokeWidth={1} strokeDasharray="4 4" />)}
      <Path d={area} fill={BLUE} fillOpacity={0.08} />
      <Path d={line} stroke={BLUE} strokeWidth={2} fill="none" />
      <Circle cx={x(0)} cy={y(data[0].value)} r={4} fill="#ffffff" stroke={BLUE} strokeWidth={2} />
      {last > 0 && <Circle cx={x(last)} cy={y(data[last].value)} r={4} fill={BLUE} />}
    </Svg>
    <View style={[styles.row, { marginTop: 6 }]}>
      <Text style={styles.muted}>{shortDate(data[0].label)} · {number(data[0].value)}</Text>
      {last > 0 && <Text style={styles.muted}>{shortDate(data[last].label)} · {number(data[last].value)}</Text>}
    </View>
  </View>
}

function ListCard({ title, unit, rows, bars }: { title: string; unit: string; rows: Row[]; bars?: boolean }) {
  const max = Math.max(1, ...rows.map(r => r.value))
  return <View style={styles.card}>
    <View style={[styles.row, { marginBottom: 8 }]}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.muted}>{unit}</Text>
    </View>
    {!rows.length ? <Text style={styles.muted}>No data for this period.</Text> : rows.map((row, i) => <View key={i} wrap={false} style={bars ? { paddingVertical: 5 } : styles.listRow}>
      <View style={styles.row}>
        <Text style={{ maxWidth: "80%" }}>{row.label}</Text>
        <Text style={{ fontFamily: "Helvetica-Bold" }}>{number(row.value)}</Text>
      </View>
      {bars && <View style={{ backgroundColor: TILE, borderRadius: 3, height: 5, marginTop: 4 }}>
        <View style={{ backgroundColor: BLUE, borderRadius: 3, height: 5, width: `${Math.max(2, row.value / max * 100)}%` }} />
      </View>}
    </View>)}
  </View>
}

function WebsiteReportPdf({ report }: { report: WebsiteReportPdfData }) {
  const [visitors = 0, views = 0, events = 0] = report.current
  return <Document title={report.title} author="VisualCNS">
    <Page size="A4" style={styles.page}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>VisualCNS</Text>
          <Text style={styles.title}>{report.title}</Text>
          <Text style={[styles.muted, { marginTop: 3 }]}>{rangeText(report.startDate, report.endDate)}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          {report.site ? <Text style={styles.muted}>{report.site}</Text> : null}
          <Link src={report.links.dashboard} style={[styles.link, { marginTop: 4 }]}>View dashboard in Gaia ›</Link>
        </View>
      </View>

      <View style={styles.card} wrap={false}>
        <View style={styles.row}>
          <View>
            <Text style={styles.muted}>Visitors</Text>
            <Text style={styles.big}>{number(visitors)}</Text>
          </View>
          <View><Text style={styles.pill}>{change(visitors, report.previous[0])}</Text></View>
        </View>
        {report.daily.length ? <View style={{ marginTop: 14 }}><TrafficChart data={report.daily} /></View>
          : <Text style={[styles.muted, { marginTop: 14 }]}>No visitor data for this period.</Text>}
      </View>

      <View style={{ flexDirection: "row", gap: 12 }} wrap={false}>
        <View style={[styles.card, { flex: 1 }]}>
          <Text style={styles.muted}>Page views</Text>
          <Text style={styles.medium}>{number(views)}</Text>
          <Text style={[styles.muted, { marginTop: 4 }]}>{visitors ? `${(views / visitors).toFixed(1)} per visitor` : "No visitors"}</Text>
        </View>
        <View style={[styles.card, { flex: 1 }]}>
          <Text style={styles.muted}>Key events</Text>
          <Text style={styles.medium}>{number(events)}</Text>
          <Text style={[styles.muted, { marginTop: 4 }]}>{events ? change(events, report.previous[2]) : "No key events set up"}</Text>
        </View>
      </View>

      <ListCard title="Sources" unit="Sessions" rows={report.sources} bars />
      <ListCard title="Pages" unit="Views" rows={report.pages} />

      <View style={[styles.card, { backgroundColor: "#eef0fe", borderColor: "#eef0fe" }]} wrap={false}>
        <Text style={{ fontFamily: "Helvetica-Bold" }}>Get monthly analytics by email</Text>
        <Text style={[styles.muted, { marginTop: 3 }]}>See key trends and performance in one summary.</Text>
        <Link src={report.links.emailReports} style={[styles.link, { marginTop: 6 }]}>Set up email reports</Link>
      </View>

      <View style={styles.footer} wrap={false}>
        <Link src={report.links.dashboard} style={styles.link}>View dashboard</Link>
        <Link src="https://visualcns.com" style={styles.link}>visualcns.com</Link>
        <Link src="https://visualcns.com/privacy" style={styles.link}>Privacy Policy</Link>
      </View>
    </Page>
  </Document>
}

export function renderWebsiteReportPdf(report: WebsiteReportPdfData) {
  return renderToBuffer(<WebsiteReportPdf report={report} />)
}
