/** The footer under every branded email, used by both the sent email and the in-app preview. */

export const X_URL = "https://x.com/visualcns"
export const LINKEDIN_URL = "https://www.linkedin.com/company/visualng"
export const INSTAGRAM_URL = "https://www.instagram.com/visual.cns/"
export const OFFICE_ADDRESS = "30 N Gould St Ste R, Sheridan, WY 82801, USA"

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")
}

/** VisualCNS's own emails give the full office address in place of just the city. Other companies keep theirs. */
export function emailFooterAddress(address: string, website: string) {
  const isVisualCns = /^(?:https?:\/\/)?(?:www\.)?visualcns\.com\/?$/i.test(website.trim())
  return isVisualCns && (!address.trim() || address.trim() === "Lagos, Nigeria") ? OFFICE_ADDRESS : address
}

export function emailFooterHtml({ origin, name, address, website, websiteUrl, note = "" }: {
  origin: string
  name: string
  address: string
  website: string
  websiteUrl: string
  /** Ready-made HTML, such as the unsubscribe line. */
  note?: string
}) {
  const link = "color:#6d7280;text-decoration:underline;"
  const icon = (href: string, file: string, label: string) =>
    `<td style="padding:0 16px 0 0;line-height:0;"><a href="${href}" style="text-decoration:none;"><img src="${origin}/email/${file}" width="32" height="32" alt="${label}" style="display:block;width:32px;height:32px;border:0;"></a></td>`
  const fullAddress = emailFooterAddress(address, website)
  // The logo already names VisualCNS, so only another company's name is written out.
  const showName = fullAddress !== OFFICE_ADDRESS && name !== "VisualCNS"
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${icon(LINKEDIN_URL, "linkedin.png", "LinkedIn")}${icon(INSTAGRAM_URL, "instagram.png", "Instagram")}${icon(X_URL, "x.png", "X")}</tr></table>`
    + `<div style="margin-top:18px;">`
    + (showName ? `<div style="font-weight:700;">${escapeHtml(name)}</div>` : "")
    + (website ? `<div><a href="${escapeHtml(websiteUrl)}" style="${link}">${escapeHtml(website)}</a></div>` : "")
    + (fullAddress ? `<div>${escapeHtml(fullAddress)}</div>` : "")
    + `<div><a href="${origin}/help" style="${link}">Help center</a> &middot; <a href="${origin}/terms" style="${link}">Terms of use</a></div>`
    + (note ? `<div style="margin-top:12px;">${note}</div>` : "")
    + `</div>`
    + `<div style="margin-top:28px;line-height:0;"><a href="${origin}" style="display:inline-block;text-decoration:none;"><img src="${origin}/email/logo-grey.png" width="120" alt="VisualCNS" style="display:block;width:120px;height:auto;border:0;"></a></div>`
}
