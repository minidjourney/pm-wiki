import { serializeJsonLd } from "@/lib/jsonld";

/** One JSON-LD block. Every new structured-data sink goes through lib/jsonld.ts. */
export function JsonLdScript({ graph }: { graph: Record<string, unknown>[] }) {
  if (!graph.length) return null;
  const payload = { "@context": "https://schema.org", "@graph": graph };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(payload) }} />;
}
