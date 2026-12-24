const FIRST_NAME_TAG = /(?:\{{1,2}|\[)(?:\s|&nbsp;)*first(?:\s|&nbsp;|_)*name(?:\s|&nbsp;)*(?:\}{1,2}|\])/gi

/** Swaps "{first name}" for the person's first name, or "there" when the name isn't known. */
export function fillFirstName(value: string, name?: string) {
  const first = name?.trim().split(/\s+/)[0]
  return value.replace(FIRST_NAME_TAG, () => first || "there")
}
