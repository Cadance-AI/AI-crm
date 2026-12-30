const isLowercase = (value) => value === value.toLowerCase()

/** Keeps the casing people typed. Older records were saved in lowercase, so those get capitalised. */
export function displayName(value) {
  if (!value) return ''
  const text = String(value)
  if (!isLowercase(text)) return text
  return text.replace(/(^|[\s\-(/])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase())
}

/** CSS class that capitalises older lowercase records and leaves typed casing alone. */
export function nameCaseClass(value) {
  return value && isLowercase(String(value)) ? 'capitalize' : ''
}

/** State or country. Short lowercase codes such as "tx" become "TX". */
export function displayRegion(value) {
  if (!value) return ''
  const text = String(value).trim()
  if (text.length <= 3 && isLowercase(text)) return text.toUpperCase()
  return displayName(text)
}

export function displayPlace({ city, state, country } = {}, { withCountry = false } = {}) {
  return [displayName(city), displayRegion(state), withCountry ? displayRegion(country) : '']
    .filter(Boolean)
    .join(', ')
}
