// What the changed components actually put on the screen. The source-pattern tests in this folder
// say how the code is written; these run the components and read the result, so a wrong address,
// a wrong label, a false sentence, or an element that is there but hidden fails here.
// Needs the TypeScript compiler (see helpers/render.mjs). A real browser is still the final check
// for layout; this guards the parts that can be read from the rendered tree.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";
import {
  compileTsx,
  render,
  findAll,
  textOf,
  hiddenReason,
  unclickableReason,
  inlineStyled,
  plain,
  iconStubs,
  cnStub,
} from "./helpers/render.mjs";

registerAliases();

const locale = await import(srcUrl("lib/locale.ts"));
const anchors = (tree) => findAll(tree, (n) => n.tag === "a");
const tokens = (n) => String(n.props.className ?? "").split(/\s+/).filter(Boolean);

// ---- language switcher ----
// Mounted with a small hook runtime, so the phone menu is opened by pressing its real button and the
// query string arrives through the real callback, the way they do in the browser.
function mountSwitcher({ pathname, variant }) {
  const slots = [];
  const refs = [];
  let cursor = 0;
  let effectCursor = 0;
  let pending = [];
  const ran = [];
  let syncQuery = null;
  const slot = (initial) => {
    const k = cursor++;
    if (!(k in slots)) slots[k] = initial;
    return k;
  };
  const react = {
    Suspense: ({ children }) => children,
    useState: (initial) => {
      const k = slot(initial);
      return [slots[k], (next) => { slots[k] = typeof next === "function" ? next(slots[k]) : next; }];
    },
    useRef: () => {
      const k = cursor;
      const ref = slots[slot({ current: null })];
      if (!refs.includes(ref)) refs[k] = ref;
      return ref;
    },
    // Effects are collected while drawing and run by settle(), with React's rule: on the first
    // run and whenever a dependency changed, after the previous run's cleanup.
    useEffect: (fn, deps) => {
      pending.push({ k: effectCursor++, fn, deps });
    },
    useId: () => "menu-id",
  };
  const { LanguageSwitcher } = compileTsx("components/layout/LanguageSwitcher.tsx", {
    react,
    "next/navigation": { usePathname: () => pathname },
    "@/components/layout/SearchParamsSync": {
      SearchParamsSync: ({ onChange }) => {
        syncQuery = onChange;
        return null;
      },
    },
    "lucide-react": iconStubs,
    "@/lib/utils": { cn: cnStub },
    "@/lib/locale": locale,
  });
  const draw = () => {
    cursor = 0;
    effectCursor = 0;
    pending = [];
    return render(LanguageSwitcher({ variant }));
  };
  const settle = () => {
    for (let round = 0; round < 3; round += 1) {
      draw();
      for (const { k, fn, deps } of pending) {
        const before = ran[k];
        const changed = !before || !deps || !before.deps || deps.length !== before.deps.length || deps.some((d, i) => !Object.is(d, before.deps[i]));
        if (!changed) continue;
        if (typeof before?.cleanup === "function") before.cleanup();
        ran[k] = { deps, cleanup: fn() };
      }
    }
    return draw();
  };
  return {
    draw,
    /** Draw, run the effects that are due, and draw again (what the browser shows once React has settled). */
    settle,
    /** The refs the component created, in order (the first is the switcher's root element). */
    refs: () => refs.filter(Boolean),
    /** The address bar's query string, delivered the way SearchParamsSync delivers it. */
    setQuery: (query) => {
      draw();
      assert.equal(typeof syncQuery, "function", "the switcher did not render SearchParamsSync");
      syncQuery(query);
    },
    /** Press the phone menu button. */
    pressMenuButton: () => {
      const buttons = findAll(draw(), (n) => n.tag === "button");
      assert.equal(buttons.length, 1, "phone menu button");
      buttons[0].el.props.onClick({});
    },
    menuButton: () => findAll(draw(), (n) => n.tag === "button")[0].el,
  };
}

/** Every language link the visitor can reach: the menu variant as is, the header variant with its phone menu opened. */
function switcherLinks({ pathname, variant, query }) {
  const ui = mountSwitcher({ pathname, variant });
  if (query !== undefined) ui.setQuery(query);
  if (variant === "header") ui.pressMenuButton();
  return anchors(ui.draw());
}

// Where each language link must lead from each kind of page.
const TARGETS = {
  "/": { ko: "/", en: "/en", ja: "/ja" },
  "/en": { ko: "/", en: "/en", ja: "/ja" },
  "/models/example": { ko: "/models/example", en: "/en/models/example", ja: "/ja" },
  "/en/models/example": { ko: "/models/example", en: "/en/models/example", ja: "/ja" },
  "/guides/example": { ko: "/guides/example", en: "/en/guides/example", ja: "/ja" },
  "/blog": { ko: "/blog", en: "/en", ja: "/ja" },
};
const LANGUAGE_NAMES = { ko: "한국어", en: "English", ja: "日本語" };
const LINK_PLACES = { menu: ["nav"], header: ["div > div > ul > li", "div > nav"] };
const LINK_PROPS = ["aria-current", "aria-label", "className", "href", "hrefLang", "lang", "onAuxClick", "onClick", "title"];

test("language switcher, as rendered: every link is visible, clickable, correctly named and leads to that language's address", () => {
  for (const [pathname, expected] of Object.entries(TARGETS)) {
    const current = locale.getLocaleFromPath(pathname);
    for (const [variant, count] of [["menu", 3], ["header", 6]]) {
      const where = `${variant} on ${pathname}`;
      const links = switcherLinks({ pathname, variant });
      assert.equal(links.length, count, where);
      for (const link of links) {
        const lang = link.el.props.hrefLang;
        const selected = lang === current;
        assert.ok(Object.hasOwn(expected, lang), `${where}: unexpected language ${lang}`);
        // Nothing but these attributes: no target, no inline style, no extra behaviour.
        assert.deepEqual(Object.keys(link.el.props).sort(), LINK_PROPS, `${where}: ${lang} link attributes`);
        assert.equal(link.el.props.href, expected[lang], `${where}: ${lang} link`);
        assert.equal(link.el.props.lang, lang, where);
        assert.equal(link.el.props["aria-current"], selected ? "page" : undefined, `${where}: ${lang} selected state`);
        assert.equal(link.el.props["aria-label"], `${LANGUAGE_NAMES[lang]}${selected ? " (selected)" : ""}`, `${where}: ${lang} spoken name`);
        assert.equal(link.el.props.title, lang === "ja" ? "日本語 — Coming soon" : LANGUAGE_NAMES[lang], `${where}: ${lang} tooltip`);
        assert.equal(hiddenReason(link), null, `${where}: ${lang} link`);
        assert.equal(unclickableReason(link), null, `${where}: ${lang} link`);
        assert.ok(textOf(link.el).trim().length > 0, `${where}: ${lang} link has no text`);
        // Where the link sits: no extra wrapper between it and its list (a wrapper can clip or cover it).
        const chain = link.ancestors.map((a) => a.tag).join(" > ");
        assert.ok(LINK_PLACES[variant].includes(chain), `${where}: ${lang} link sits in "${chain}"`);
      }
      const langs = links.map((l) => l.el.props.hrefLang).sort();
      assert.deepEqual(langs, [...Object.keys(expected), ...(count === 6 ? Object.keys(expected) : [])].sort(), where);
    }
  }
});

test("language switcher, as rendered: the phone menu button is visible and says which language is on", () => {
  for (const [pathname, name] of [["/", "한국어"], ["/en/models/example", "English"], ["/ja", "日本語"]]) {
    const ui = mountSwitcher({ pathname, variant: "header" });
    const buttons = findAll(ui.draw(), (n) => n.tag === "button");
    assert.equal(buttons.length, 1, pathname);
    assert.equal(hiddenReason(buttons[0]), null, pathname);
    assert.equal(unclickableReason(buttons[0]), null, pathname);
    const props = buttons[0].el.props;
    assert.deepEqual(Object.keys(props).sort(), ["aria-controls", "aria-expanded", "aria-haspopup", "aria-label", "className", "onClick", "type"], pathname);
    assert.equal(props["aria-label"], `Language: ${name}`, pathname);
    assert.equal(props["aria-haspopup"], "listbox", pathname);
    assert.equal(props.type, "button", pathname);
    assert.equal(buttons[0].ancestors.map((a) => a.tag).join(" > "), "div > div", pathname);
  }
});

test("language switcher: Escape and a press outside close the phone menu; another key or a press inside does not", () => {
  const previous = globalThis.document;
  const listeners = new Map();
  globalThis.document = {
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: (type, fn) => { if (listeners.get(type) === fn) listeners.delete(type); },
  };
  try {
    const ui = mountSwitcher({ pathname: "/", variant: "header" });
    const isOpen = () => anchors(ui.draw()).length === 6;
    ui.settle();
    assert.equal(isOpen(), false);
    assert.equal(listeners.size, 0, "closed: nothing listens");
    ui.refs()[0].current = { contains: (target) => target === "inside" };
    const open = () => {
      ui.pressMenuButton();
      ui.settle();
      assert.equal(isOpen(), true);
      assert.deepEqual([...listeners.keys()].sort(), ["keydown", "pointerdown"]);
    };

    open();
    listeners.get("keydown")({ key: "Enter" });
    ui.settle();
    assert.equal(isOpen(), true, "another key leaves it open");
    listeners.get("keydown")({ key: "Escape" });
    ui.settle();
    assert.equal(isOpen(), false, "Escape closes it");
    assert.equal(listeners.size, 0, "closed again: listeners removed");

    open();
    listeners.get("pointerdown")({ target: "inside" });
    ui.settle();
    assert.equal(isOpen(), true, "a press inside the switcher leaves it open");
    listeners.get("pointerdown")({ target: "outside" });
    ui.settle();
    assert.equal(isOpen(), false, "a press outside closes it");
    assert.equal(listeners.size, 0);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test("language switcher, as rendered: the phone menu opens and closes with its button", () => {
  const ui = mountSwitcher({ pathname: "/", variant: "header" });
  assert.equal(anchors(ui.draw()).length, 3, "closed: only the wide-screen control's links");
  assert.equal(ui.menuButton().props["aria-expanded"], false);
  assert.equal(findAll(ui.draw(), (n) => n.tag === "ul").length, 0);

  ui.pressMenuButton();
  assert.equal(anchors(ui.draw()).length, 6, "open: the phone list is added");
  assert.equal(ui.menuButton().props["aria-expanded"], true);
  const lists = findAll(ui.draw(), (n) => n.tag === "ul");
  assert.equal(lists.length, 1);
  assert.equal(lists[0].el.props.id, ui.menuButton().props["aria-controls"]);

  ui.pressMenuButton();
  assert.equal(anchors(ui.draw()).length, 3, "closed again");
});

test("language switcher, as rendered: the phone control and the wide-screen control swap at the same width", () => {
  const ui = mountSwitcher({ pathname: "/", variant: "header" });
  ui.pressMenuButton();
  const tree = ui.draw();
  const phoneGroup = findAll(tree, (n) => n.tag === "div" && tokens(n).some((t) => /^(sm|md|lg|xl|2xl):hidden$/.test(t)));
  assert.equal(phoneGroup.length, 1, "phone group");
  const phoneHidesAt = tokens(phoneGroup[0].el).find((t) => t.endsWith(":hidden")).split(":")[0];
  const wide = findAll(tree, (n) => n.tag === "nav" && tokens(n).includes("hidden"));
  assert.equal(wide.length, 1, "wide-screen control");
  const shows = tokens(wide[0].el).filter((t) => /^(sm|md|lg|xl|2xl):(flex|inline-flex|block|inline-block|grid)$/.test(t));
  assert.equal(shows.length, 1, "wide-screen control: one width at which it appears");
  // A gap (phone control gone, wide control not yet shown) or an overlap would leave some width with none or two.
  assert.equal(shows[0].split(":")[0], phoneHidesAt);
  assert.equal(findAll(phoneGroup[0].el.children, (n) => n.tag === "a").length, 3);
  assert.equal(findAll(wide[0].el.children, (n) => n.tag === "a").length, 3);
  assert.deepEqual(inlineStyled(tree), []);
});

test("language switcher, as rendered: the current filter or query travels with the switch", () => {
  for (const variant of ["menu", "header"]) {
    const hrefs = (pathname, query) => Object.fromEntries(switcherLinks({ pathname, variant, query }).map((l) => [l.el.props.hrefLang, l.el.props.href]));
    assert.deepEqual(hrefs("/", "category=ebike"), { ko: "/?category=ebike", en: "/en?category=ebike", ja: "/ja?category=ebike" }, variant);
    assert.deepEqual(hrefs("/en/models/example", "ref=abc"), { ko: "/models/example?ref=abc", en: "/en/models/example?ref=abc", ja: "/ja?ref=abc" }, variant);
    assert.deepEqual(hrefs("/", ""), { ko: "/", en: "/en", ja: "/ja" }, variant);
  }
});

test("language switcher: a click and a middle-click store the choice; a right-click does not", () => {
  const previous = globalThis.document;
  try {
    for (const variant of ["menu", "header"]) {
      for (const link of switcherLinks({ pathname: "/", variant })) {
        const lang = link.el.props.hrefLang;
        const other = lang === "ko" ? "en" : "ko";
        const saved = () => (globalThis.document.cookie.match(/^pmwiki_locale=([a-z]+);/) ?? [])[1];
        const reset = () => {
          const jar = { cookie: "" };
          jar.cookie = ["pmwiki_locale=" + other, "path=/"].join(";");
          globalThis.document = jar;
        };

        reset();
        link.el.props.onClick({ button: 0 });
        assert.equal(saved(), lang, `${variant} ${lang}: click`);

        // Middle-click opens a new tab, with or without a modifier key held.
        for (const keys of [{}, { shiftKey: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }, { ctrlKey: true, shiftKey: true }, { ctrlKey: true, shiftKey: true, altKey: true, metaKey: true }]) {
          reset();
          link.el.props.onAuxClick({ button: 1, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...keys });
          assert.equal(saved(), lang, `${variant} ${lang}: middle-click ${JSON.stringify(keys)}`);
        }

        // Right button (context menu) and the back/forward side buttons do not open the link.
        for (const button of [2, 3, 4]) {
          reset();
          link.el.props.onAuxClick({ button });
          assert.equal(saved(), other, `${variant} ${lang}: button ${button} must not change the saved language`);
        }
      }
    }
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

// ---- not-found screens ----
const NOT_FOUND = [
  {
    file: "app/(ko)/not-found.tsx",
    golden: "golden/not-found.ko.json",
    lang: "ko",
    heading: "페이지를 찾을 수 없습니다",
    explanation: "주소가 바뀌었거나 삭제된 페이지입니다. 위쪽 돋보기로 모델명을 검색하거나 아래에서 다시 찾아보세요.",
    navLabel: "종류별 모델",
    links: [
      ["/", "홈으로"],
      ["/models", "전체 모델 목록"],
      ["/guides", "구매 가이드"],
      ["/categories/kickboard", "전동킥보드"],
      ["/categories/ebike", "전기자전거"],
      ["/categories/scooter", "전동스쿠터"],
      ["/categories/unicycle", "전동 외발휠"],
    ],
  },
  {
    file: "app/en/not-found.tsx",
    golden: "golden/not-found.en.json",
    lang: "en",
    heading: "Page not found",
    explanation: "This address has changed or the page was removed. Use the search icon above or start again below.",
    navLabel: "Models by category",
    links: [
      ["/en", "Back to home"],
      ["/en/models", "All models"],
      ["/en/guides", "Buying guides"],
      ["/en/categories/kickboard", "E-Kickboard"],
      ["/en/categories/ebike", "E-Bike"],
      ["/en/categories/scooter", "E-Scooter"],
      ["/en/categories/unicycle", "E-Unicycle"],
    ],
  },
];

test("not-found screens, as rendered: a visible heading, a true explanation and seven working links in the page's own language", () => {
  for (const spec of NOT_FOUND) {
    const tree = render(compileTsx(spec.file).default());
    assert.equal(tree.length, 1, spec.file);
    assert.equal(tree[0].tag, "main", spec.file);

    const headings = findAll(tree, (n) => n.tag === "h1");
    assert.equal(headings.length, 1, spec.file);
    assert.equal(textOf(headings[0].el), spec.heading, spec.file);
    assert.equal(hiddenReason(headings[0]), null, spec.file);

    // All the words on the screen, in order: nothing else is said.
    const words = findAll(tree, (n) => n.children.length > 0 && n.children.every((c) => typeof c === "string"));
    for (const hit of words) assert.equal(hiddenReason(hit), null, `${spec.file}: "${textOf(hit.el)}"`);
    assert.deepEqual(
      words.map((hit) => textOf(hit.el).replace(/\s+/g, " ").trim()),
      ["404", spec.heading, spec.explanation, ...spec.links.map(([, label]) => label)],
      spec.file
    );

    const links = anchors(tree);
    assert.deepEqual(links.map((l) => [l.el.props.href, textOf(l.el).trim()]), spec.links, spec.file);
    for (const link of links) {
      assert.equal(hiddenReason(link), null, `${spec.file}: ${link.el.props.href}`);
      assert.equal(unclickableReason(link), null, `${spec.file}: ${link.el.props.href}`);
    }
    assert.deepEqual(findAll(tree, (n) => n.tag === "nav").map((hit) => hit.el.props["aria-label"]), [spec.navLabel], spec.file);
    assert.deepEqual(inlineStyled(tree), [], spec.file);

    // The category names are the ones the rest of the site uses.
    for (const [href, label] of spec.links.slice(3)) {
      assert.equal(label, locale.CATEGORY_LABELS[spec.lang][href.split("/").pop()], `${spec.file}: ${href}`);
    }
  }
});

// These two screens are fixed content, so the whole rendered tree is pinned: any change to their
// words, addresses, attributes or classes must be made on purpose, together with the stored copy
// (rewrite it with PMWIKI_UPDATE_GOLDEN=1 after checking the screen in a browser).
test("not-found screens, as rendered: identical to the stored copy checked in a browser", () => {
  for (const spec of NOT_FOUND) {
    const stored = fileURLToPath(new URL(spec.golden, import.meta.url));
    const actual = JSON.stringify(plain(render(compileTsx(spec.file).default())), null, 1) + "\n";
    if (process.env.PMWIKI_UPDATE_GOLDEN === "1") fs.writeFileSync(stored, actual);
    assert.ok(fs.existsSync(stored), `${spec.golden} is missing`);
    assert.equal(actual, fs.readFileSync(stored, "utf8"), spec.file);
  }
  assert.notEqual(process.env.PMWIKI_UPDATE_GOLDEN, "1", "stored copies were rewritten; run again without PMWIKI_UPDATE_GOLDEN");
});

// ---- model card price line ----
const seo = await import(srcUrl("lib/seo.ts"));
const cardModules = async (pathname) => ({
  "next/link": { __esModule: true, default: "a" },
  "next/navigation": { usePathname: () => pathname },
  "lucide-react": iconStubs,
  "@/lib/utils": { cn: cnStub },
  "@/lib/locale": locale,
  "@/components/ui/badge": { Badge: "badge" },
  "@/lib/pm-score": { calculateValueScore: () => null },
  "@/store/useCompareStore": {
    MAX_COMPARE_COUNT: 3,
    useCompareStore: (select) => select({ add: () => {}, remove: () => {}, has: () => false, items: [] }),
  },
  "@/lib/ui-copy": await import(srcUrl("lib/ui-copy.ts")),
  "@/lib/seo": seo,
  "@/lib/locale-routing": await import(srcUrl("lib/locale-routing.ts")),
  "@/lib/card-price": await import(srcUrl("lib/card-price.ts")),
});

const CARD = {
  slug: "sample-model",
  category: "kickboard",
  manufacturer: "샘플",
  model_name: "샘플 모델",
  model_name_en: "Sample Model",
  sub_model: null,
  image_url: null,
  original_price: null,
  used_price_min: null,
  used_price_max: null,
  used_price_min_usd: null,
  used_price_max_usd: null,
  original_price_usd: null,
  range_official: 40,
  weight: 20,
  motor_power_peak: 500,
  max_speed: 25,
};

const PRICE_LABELS = ["신품가", "중고 시세 참고", "가격 정보 없음", "Used-price estimate", "MSRP", "Price"];
const BOX_WITH_PRICE = "pointer-events-none relative z-10 mb-2.5 rounded-lg bg-blue-50 px-3 py-1.5 dark:bg-blue-950/30 sm:py-2";
const BOX_WITHOUT_PRICE = "pointer-events-none relative z-10 mb-2.5 rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-slate-800 sm:py-2";
const LABEL_CLASS = "text-[11px] text-muted-foreground";
const VALUE_CLASS = "text-base font-bold text-blue-600 sm:text-lg dark:text-blue-400";
const priceBox = (className, ...lines) => ({
  tag: "div",
  props: { className },
  children: lines.map(([lineClass, text]) => ({ tag: "p", props: { className: lineClass }, children: [text] })),
});

/** The card's price box (the parent of the price label) as plain data, plus every text on the card. */
async function card(pathname, over) {
  const { ModelCard } = compileTsx("components/home/ModelCard.tsx", await cardModules(pathname));
  const tree = render(ModelCard({ model: { ...CARD, ...over } }));
  assert.equal(tree.length, 1, "one card");
  const labels = findAll(tree, (n) => n.tag === "p" && PRICE_LABELS.includes(textOf(n).trim()));
  assert.equal(labels.length, 1, `exactly one price label, got ${JSON.stringify(labels.map((l) => textOf(l.el)))}`);
  // The box sits in the card's own flow: directly inside the card, seen, with no inline style anywhere.
  assert.equal(labels[0].ancestors.length, 2, "price box is a direct child of the card");
  assert.equal(hiddenReason(labels[0]), null);
  assert.deepEqual(inlineStyled(tree), []);
  const allText = findAll(tree, (n) => n.children.length > 0 && n.children.every((c) => typeof c === "string")).map((hit) => textOf(hit.el).trim());
  return { box: plain([labels[0].ancestors.at(-1)])[0], allText };
}

test("model card, as rendered (Korean): list price, else the used-price band, else no price, in the usual price box", async () => {
  const band = await card("/", { used_price_min: 830000, used_price_max: 1080000 });
  assert.deepEqual(band.box, priceBox(BOX_WITH_PRICE, [LABEL_CLASS, "중고 시세 참고"], [VALUE_CLASS, "83만~108만 원"]));

  const list = await card("/", { original_price: 1290000, used_price_min: 830000, used_price_max: 1080000 });
  assert.deepEqual(list.box, priceBox(BOX_WITH_PRICE, [LABEL_CLASS, "신품가"], [VALUE_CLASS, "129만 원"]));

  const none = await card("/", {});
  assert.deepEqual(none.box, priceBox(BOX_WITHOUT_PRICE, ["text-xs text-muted-foreground", "가격 정보 없음"]));

  // The same on a category page (also Korean).
  const category = await card("/categories/kickboard", { used_price_min: 400000, used_price_max: 400000 });
  assert.deepEqual(category.box, priceBox(BOX_WITH_PRICE, [LABEL_CLASS, "중고 시세 참고"], [VALUE_CLASS, "40만 원"]));

  for (const c of [band, list, none, category]) {
    assert.ok(!c.allText.some((t) => /\$|USD|MSRP/.test(t)), JSON.stringify(c.allText));
  }
});

test("model card, as rendered (English): dollars only, and an honest line when there is no dollar price", async () => {
  const estimate = await card("/en", { used_price_min_usd: 400, used_price_max_usd: 600, original_price: 1290000 });
  assert.deepEqual(estimate.box, priceBox(BOX_WITH_PRICE, [LABEL_CLASS, "Used-price estimate"], [VALUE_CLASS, "$400–$600"]));

  const msrp = await card("/en", { original_price_usd: 1200, used_price_min: 830000, used_price_max: 1080000 });
  assert.deepEqual(msrp.box, priceBox(BOX_WITH_PRICE, [LABEL_CLASS, "MSRP"], [VALUE_CLASS, "$1,200"]));

  for (const over of [{}, { used_price_min: 830000, used_price_max: 1080000 }, { original_price: 1290000 }]) {
    const none = await card("/en", over);
    assert.deepEqual(
      none.box,
      priceBox(BOX_WITHOUT_PRICE, [LABEL_CLASS, "Price"], ["text-base font-bold text-muted-foreground sm:text-lg", "USD price unavailable"]),
      JSON.stringify(over)
    );
  }

  for (const c of [estimate, msrp]) {
    assert.ok(!c.allText.some((t) => /만 원|[0-9]원|신품가|중고 시세|가격 정보/.test(t)), JSON.stringify(c.allText));
  }
});
