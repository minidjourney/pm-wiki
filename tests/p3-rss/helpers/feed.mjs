import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

/** Parse feed XML with Python's standard XML parser (a real well-formedness check). */
export function parseFeed(xml) {
  const r = spawnSync("python3", ["-B", join(HERE, "xml_check.py")], {
    input: Buffer.from(xml, "utf8"),
  });
  const out = r.stdout.toString("utf8");
  assert.equal(r.status, 0, `RSS XML parse failed (rc=${r.status}): ${out} ${r.stderr.toString("utf8")}`);
  return JSON.parse(out);
}
