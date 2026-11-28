// 옵션 B (없는 모델 주소 메타데이터: noindex 유지 + 부모 canonical·hreflang 상속 차단) 시험. 자체 포함.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = process.env.PMWIKI_SRC ? resolve(process.env.PMWIKI_SRC) : resolve(HERE, "..", "..");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const countMatches = (src, re) => (src.match(re) || []).length;

const FILES = {
  ko: "app/(ko)/models/[slug]/page.tsx",
  en: "app/en/models/[slug]/page.tsx",
};

for (const [locale, rel] of Object.entries(FILES)) {
  test(`옵션 B(${locale}): 없는 모델 분기는 noindex 와 함께 alternates: null 을 넣는다`, () => {
    const src = stripComments(read(rel));
    const m = src.match(/if \(!data\) return \{[\s\S]*?\};/);
    assert.ok(m, "없는 모델 분기(if (!data) return {...})를 찾아야 한다");
    assert.match(m[0], /robots:\s*\{\s*index:\s*false,\s*follow:\s*true\s*\}/, "noindex, follow 가 있어야 한다");
    assert.match(m[0], /alternates:\s*null/, "alternates: null 이 있어야 한다(부모 canonical·hreflang 상속 차단)");
  });

  test(`옵션 B(${locale}): noindex 는 없는 모델 분기 한 곳뿐이다(정상 모델 전체가 noindex 되는 회귀 가드)`, () => {
    const src = stripComments(read(rel));
    assert.equal(countMatches(src, /index:\s*false/g), 1, "index: false 는 한 번만 나와야 한다");
  });

  test(`옵션 B(${locale}): 정상 모델 분기는 자기 canonical 을 유지한다`, () => {
    const src = stripComments(read(rel));
    assert.ok(countMatches(src, /alternates:\s*\{\s*canonical:\s*url/g) >= 1, "정상 분기의 alternates.canonical 이 있어야 한다");
  });
}
