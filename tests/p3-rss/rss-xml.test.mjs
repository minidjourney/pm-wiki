// 옵션 P3 RSS — XML 만드는 순수 함수 시험 (lib/rss-xml.ts). 대상: PMWIKI_SRC (없으면 저장소 루트).
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerAliases, srcUrl } from "./helpers/env.mjs";
import { parseFeed } from "./helpers/feed.mjs";

registerAliases();
let mod;
const rss = async () => (mod ??= await import(srcUrl("lib/rss-xml.ts")));

const CH = {
  title: "퍼모위키",
  link: "https://www.pmwiki.kr/",
  description: "설명",
  language: "ko",
  selfLink: "https://www.pmwiki.kr/rss.xml",
};
const item = (over = {}) => ({
  title: "제목",
  link: "https://www.pmwiki.kr/models/a",
  description: "설명",
  date: "2026-11-25T01:02:03.123456+00:00",
  ...over,
});
const NOW = new Date("2026-11-25T13:00:00.000Z");
const RFC822 = /^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/;

test("escapeXml: & < > \" ' 를 모두 이스케이프한다", async () => {
  const { escapeXml } = await rss();
  assert.equal(escapeXml(`A & B < C > D " E ' F`), "A &amp; B &lt; C &gt; D &quot; E &apos; F");
});

test("escapeXml: 이미 적힌 &lt; 도 &amp;lt; 로 바뀌어 글자 그대로 보인다", async () => {
  const { escapeXml } = await rss();
  assert.equal(escapeXml("&lt;"), "&amp;lt;");
});

test("stripInvalidXmlChars: XML 1.0 에 없는 제어 문자와 짝 없는 대리 문자를 뺀다", async () => {
  const { stripInvalidXmlChars } = await rss();
  assert.equal(stripInvalidXmlChars("a\u0000b\u0001c\u000Bd\u001Fe\uFFFEf\uD83Dg"), "abcdefg");
});

test("stripInvalidXmlChars: 탭·줄바꿈·한글·이모지는 그대로 둔다", async () => {
  const { stripInvalidXmlChars } = await rss();
  const text = "중고 🛴 시세\t한줄\n끝\r";
  assert.equal(stripInvalidXmlChars(text), text);
});

test("toRfc822: 마이크로초와 +00:00·+09:00 표기를 같은 GMT 형식으로 바꾼다", async () => {
  const { toRfc822 } = await rss();
  assert.equal(toRfc822("2026-11-25T01:02:03.123456+00:00"), "Wed, 25 Nov 2026 01:02:03 GMT");
  assert.equal(toRfc822("2026-11-25T10:02:03+09:00"), "Wed, 25 Nov 2026 01:02:03 GMT");
  assert.equal(toRfc822(new Date(0)), "Thu, 01 Jan 1970 00:00:00 GMT");
});

test("toRfc822: 빈 값이나 읽을 수 없는 값은 null", async () => {
  const { toRfc822 } = await rss();
  for (const v of [null, undefined, "", "bad", "2026-13-45"]) {
    assert.equal(toRfc822(v), null, `입력 ${JSON.stringify(v)}`);
  }
});

test("buildRssXml: 특수문자·한글·이모지가 XML 로 파싱되고 원래 글자로 돌아온다", async () => {
  const { buildRssXml } = await rss();
  const title = `A & B <C> "D" 'E' 중고 🛴`;
  const xml = buildRssXml(
    CH,
    [item({ title, description: `설명 & <태그> 'q' "w"`, link: "https://www.pmwiki.kr/models/a%26b%3C" })],
    NOW
  );
  const feed = parseFeed(xml);
  assert.equal(feed.items.length, 1);
  assert.equal(feed.items[0].title, title);
  assert.equal(feed.items[0].description, `설명 & <태그> 'q' "w"`);
  assert.equal(feed.items[0].link, "https://www.pmwiki.kr/models/a%26b%3C");
  assert.equal(feed.channel.title, "퍼모위키");
});

test("buildRssXml: pubDate 는 RFC 822 형식이고 값이 맞다", async () => {
  const { buildRssXml } = await rss();
  const feed = parseFeed(buildRssXml(CH, [item()], NOW));
  assert.match(feed.items[0].pubDate, RFC822);
  assert.equal(feed.items[0].pubDate, "Wed, 25 Nov 2026 01:02:03 GMT");
});

test("buildRssXml: 항목은 최대 50개이고, 넘치면 가장 오래된 항목을 뺀다", async () => {
  const { buildRssXml, RSS_MAX_ITEMS } = await rss();
  assert.equal(RSS_MAX_ITEMS, 50);
  const day = (i) => new Date(Date.UTC(2026, 10, 1) + i * 86400000).toISOString();
  const items = Array.from({ length: 60 }, (_, i) =>
    item({ title: `t${i}`, link: `https://www.pmwiki.kr/models/m${i}`, date: day(i) })
  );
  const feed = parseFeed(buildRssXml(CH, items.reverse(), NOW));
  assert.equal(feed.items.length, 50);
  assert.deepEqual(
    feed.items.map((x) => x.title),
    Array.from({ length: 50 }, (_, k) => `t${59 - k}`)
  );
});

test("buildRssXml: 최신순이고, 날짜를 읽을 수 없는 항목은 맨 뒤에 pubDate 없이 온다", async () => {
  const { buildRssXml } = await rss();
  const feed = parseFeed(
    buildRssXml(
      CH,
      [
        item({ title: "없음", date: null, link: "https://www.pmwiki.kr/models/n" }),
        item({ title: "옛것", date: "2026-11-02T00:00:00+00:00", link: "https://www.pmwiki.kr/models/o" }),
        item({ title: "깨짐", date: "bad", link: "https://www.pmwiki.kr/models/b" }),
        item({ title: "새것", date: "2026-11-03T00:00:00+00:00", link: "https://www.pmwiki.kr/models/s" }),
      ],
      NOW
    )
  );
  assert.deepEqual(feed.items.slice(0, 2).map((x) => x.title), ["새것", "옛것"]);
  assert.deepEqual(feed.items.slice(2).map((x) => x.title).sort(), ["깨짐", "없음"]);
  assert.ok(feed.items.slice(2).every((x) => x.pubDate === null), "날짜 없는 항목에는 pubDate 가 없어야 한다");
});

test("buildRssXml: 날짜가 같으면 주소 오름차순이라 출력 순서가 정해져 있다", async () => {
  const { buildRssXml } = await rss();
  const same = "2026-11-25T01:02:03+00:00";
  const feed = parseFeed(
    buildRssXml(
      CH,
      [
        item({ title: "b", link: "https://www.pmwiki.kr/models/b", date: same }),
        item({ title: "a", link: "https://www.pmwiki.kr/models/a", date: same }),
      ],
      NOW
    )
  );
  assert.deepEqual(feed.items.map((x) => x.title), ["a", "b"]);
});

test("buildRssXml: 항목이 없으면 항목 0개인 유효한 피드다", async () => {
  const { buildRssXml } = await rss();
  const feed = parseFeed(buildRssXml(CH, [], NOW));
  assert.equal(feed.items.length, 0);
  assert.equal(feed.channel.title, "퍼모위키");
});

test("buildRssXml: 주소가 https://www.pmwiki.kr/ 로 시작하지 않으면 던진다", async () => {
  const { buildRssXml } = await rss();
  const bad = [
    "http://www.pmwiki.kr/models/x",
    "https://pmwiki.kr/models/x",
    "https://evil.example/https://www.pmwiki.kr/x",
    "https://www.pmwiki.kr",
  ];
  for (const link of bad) {
    assert.throws(() => buildRssXml(CH, [item({ link })], NOW), /must start with/, `항목 주소 ${link}`);
  }
  assert.throws(() => buildRssXml({ ...CH, link: "http://www.pmwiki.kr/" }, [], NOW), /must start with/);
  assert.throws(() => buildRssXml({ ...CH, selfLink: "https://pmwiki.kr/rss.xml" }, [], NOW), /must start with/);
});

test("RSS_SITE_ORIGIN 은 lib/site.ts 의 SITE_URL 과 같다", async () => {
  const { RSS_SITE_ORIGIN } = await rss();
  const site = await import(srcUrl("lib/site.ts"));
  assert.equal(RSS_SITE_ORIGIN, site.SITE_URL);
});

test("guid 는 isPermaLink=\"true\" 이고 주소와 같다", async () => {
  const { buildRssXml } = await rss();
  const feed = parseFeed(buildRssXml(CH, [item({ link: "https://www.pmwiki.kr/blog/%EA%B8%80" })], NOW));
  assert.equal(feed.items[0].guid, "https://www.pmwiki.kr/blog/%EA%B8%80");
  assert.equal(feed.items[0].guid_isPermaLink, "true");
});

test("generatedAt 이 잘못되면 던진다", async () => {
  const { buildRssXml } = await rss();
  assert.throws(() => buildRssXml(CH, [], new Date("not a date")), /not a valid date/);
});

test("lastBuildDate 는 생성 시각의 RFC 822 형식이고, 채널 자기 주소·언어가 들어간다", async () => {
  const { buildRssXml } = await rss();
  const feed = parseFeed(buildRssXml(CH, [], NOW));
  assert.equal(feed.channel.lastBuildDate, "Wed, 25 Nov 2026 13:00:00 GMT");
  assert.match(feed.channel.lastBuildDate, RFC822);
  assert.equal(feed.channel.self, "https://www.pmwiki.kr/rss.xml");
  assert.equal(feed.channel.self_rel, "self");
  assert.equal(feed.channel.language, "ko");
});

test("대리쌍이 잘린 긴 설명(짝 없는 대리 문자)과 제어 문자도 XML 로 파싱된다", async () => {
  const { buildRssXml } = await rss();
  const cut = "🛴🛴".slice(0, 3); // "🛴" + lone high surrogate
  const feed = parseFeed(buildRssXml(CH, [item({ description: `${cut}\u0001끝` })], NOW));
  assert.equal(feed.items[0].description, "🛴끝");
});
