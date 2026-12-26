type CompanyBrand = { name?: string; logoUrl?: string; address?: string; website?: string }

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

/** Company sends and previews use only the workspace's own identity. */
export function companyEmailLayout(content: string, brand?: CompanyBrand | null, cta?: { url: string; text: string }) {
  const logo = brand?.logoUrl
  const heading = logo && /^https:\/\//i.test(logo)
    ? `<img src="${escape(logo)}" alt="${escape(brand?.name || "")}" style="max-width:160px;max-height:64px">`
    : escape(brand?.name || "")
  const action = cta?.url && /^https?:\/\//i.test(cta.url)
    ? `<p><a href="${escape(cta.url)}">${escape(cta.text)}</a></p>` : ""
  const footer = [brand?.name, brand?.address, brand?.website].filter(Boolean).join(" · ")
  return `<div style="max-width:600px;margin:auto;padding:28px;font:15px/1.65 Arial,sans-serif;color:#20232d"><strong>${heading}</strong><div style="margin:22px 0">${content}</div>${action}<small style="color:#5f6472">${escape(footer)}</small></div>`
}
