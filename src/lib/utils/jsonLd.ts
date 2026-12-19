/**
 * Serialises structured data for a <script type="application/ld+json"> tag.
 *
 * Plain JSON.stringify is not safe there: a value such as a listing name
 * containing "</script>" would close the tag and let the rest run as HTML/JS.
 * Escaping <, > and & as \u003c, \u003e and \u0026 keeps the JSON identical
 * for search engines while making it impossible to break out of the tag.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}
