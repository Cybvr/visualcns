/** Two-letter country codes (ISO 3166-1). Names come from the browser. */
const CODES = "AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ")

/** What people write that isn't the name in the list. */
const ALSO: Record<string, string> = { usa: "US", us: "US", "united states of america": "US", uk: "GB", england: "GB", scotland: "GB", wales: "GB", "great britain": "GB", uae: "AE", "ivory coast": "CI", turkey: "TR", "czech republic": "CZ" }

export const isCountry = (code: string) => CODES.includes(code)

export const countryName = (code: string) => isCountry(code) ? new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code : ""

export function countryOptions() {
  const names = new Intl.DisplayNames(["en"], { type: "region" })
  return CODES.map((code) => ({ value: code, label: names.of(code) ?? code })).sort((a, b) => a.label.localeCompare(b.label))
}

/** The country at the end of a written place, such as "Lagos, Nigeria". Empty when the last part isn't one. */
export function countryIn(...places: (string | undefined)[]) {
  const options = countryOptions()
  for (const place of places) {
    const last = place?.split(",").pop()?.trim().replace(/\.$/, "").toLowerCase()
    if (!last) continue
    const code = ALSO[last] ?? options.find((option) => option.label.toLowerCase() === last)?.value
    if (code) return code
  }
  return ""
}
