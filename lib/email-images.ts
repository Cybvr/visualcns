/** The width of the message area inside the 600px branded email. */
const CONTENT_WIDTH = 544

/**
 * Keeps every picture inside the message. The sent email has no style sheet, so a
 * picture without its own limit shows at full size and stretches the whole email,
 * which Gmail then shrinks until the text can't be read.
 * Pictures that already have a limit, or are small enough to fit, are left alone.
 */
export function fitEmailImages(html: string) {
  return html.replace(/<img\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi, (tag: string, attributes: string) => {
    const styleMatch = attributes.match(/\sstyle=(?:"([^"]*)"|'([^']*)')/i)
    const style = (styleMatch?.[1] ?? styleMatch?.[2] ?? "").trim().replace(/;$/, "")
    if (/(?:^|;)\s*max-width\s*:/i.test(style)) return tag
    const width = attributes.match(/\swidth=["']?(\d+)(?:px)?["']?(?=[\s/]|$)/i)
    if (width && Number(width[1]) <= CONTENT_WIDTH) return tag

    const fitted = [style, "max-width:100%", /(?:^|;)\s*height\s*:/i.test(style) ? "" : "height:auto"].filter(Boolean).join(";")
    const quote = styleMatch?.[2] !== undefined ? "'" : '"'
    const rest = (styleMatch ? attributes.replace(styleMatch[0], () => "") : attributes).replace(/\s*\/?\s*$/, "")
    return `<img${rest} style=${quote}${fitted};${quote}>`
  })
}
