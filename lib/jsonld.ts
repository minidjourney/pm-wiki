/**
 * Text for an inline `<script type="application/ld+json">`.
 * "<" is written as \u003c so no data value can close the script element; the result is still
 * valid JSON and parses back to the same object.
 */
export function serializeJsonLd(payload: unknown): string {
  return JSON.stringify(payload).replace(/</g, "\\u003c");
}
