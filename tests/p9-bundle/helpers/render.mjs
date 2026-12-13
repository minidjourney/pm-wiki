// Renders a .tsx file to a plain element tree: no React, no bundler, no browser.
// The TypeScript compiler (a devDependency of this project) turns JSX into calls to a small
// jsx() that records {type, props}; components are then expanded by calling them. This lets a
// test assert what a component actually puts on the screen (addresses, labels, visibility)
// instead of what its source text looks like.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { SRC } from "../../p3-rss/helpers/env.mjs";

let compiler = null;

function loadTypeScript() {
  if (compiler) return compiler;
  const tried = [];
  for (const dir of [process.env.PMWIKI_TYPESCRIPT, path.join(SRC, "node_modules", "typescript")]) {
    if (!dir) continue;
    tried.push(dir);
    try {
      compiler = createRequire(import.meta.url)(dir);
      return compiler;
    } catch {
      // try the next location
    }
  }
  throw new Error(
    `TypeScript compiler not found (tried: ${tried.join(", ")}). Run "npm ci", or set PMWIKI_TYPESCRIPT to a typescript package directory.`
  );
}

const Fragment = Symbol("Fragment");
const jsx = (type, props) => ({ type, props: props ?? {} });

/** Compile one .tsx file and return its exports. `modules` maps every import it makes. */
export function compileTsx(rel, modules = {}, { append = "" } = {}) {
  const ts = loadTypeScript();
  const source = fs.readFileSync(path.join(SRC, rel), "utf8") + append;
  const { outputText } = ts.transpileModule(source, {
    fileName: rel,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });
  const module = { exports: {} };
  const require = (id) => {
    if (id === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment };
    if (Object.hasOwn(modules, id)) return modules[id];
    throw new Error(`${rel}: unexpected import "${id}" (add it to the test's module map)`);
  };
  const run = vm.runInThisContext(`(function (module, exports, require) {${outputText}\n})`, { filename: rel });
  run(module, module.exports, require);
  return module.exports;
}

/** Expand a jsx() tree into [{tag, props, children}] with text as strings. */
export function render(node) {
  if (node == null || typeof node === "boolean") return [];
  if (typeof node === "string" || typeof node === "number") return [String(node)];
  if (Array.isArray(node)) return node.flatMap(render);
  const { type, props = {} } = node;
  if (type === Fragment) return render(props.children);
  if (typeof type === "function") return render(type(props));
  const { children, ...rest } = props;
  return [{ tag: String(type), props: rest, children: render(children) }];
}

/** Every element matching `pred`, with its ancestors (outermost first). */
export function findAll(nodes, pred, ancestors = []) {
  const out = [];
  for (const n of nodes) {
    if (typeof n === "string") continue;
    if (pred(n)) out.push({ el: n, ancestors });
    out.push(...findAll(n.children, pred, [...ancestors, n]));
  }
  return out;
}

export const textOf = (n) => (typeof n === "string" ? n : n.children.map(textOf).join(""));

const COLLAPSED = ["h-0", "w-0", "size-0", "max-h-0", "max-w-0", "scale-0", "scale-x-0", "scale-y-0"];
const SHOWN_AT_SOME_WIDTH = /^(sm|md|lg|xl|2xl):(block|inline|inline-block|flex|inline-flex|grid|inline-grid|contents)$/;

/** Why an element cannot be seen at any screen width, or null when it can. */
export function hiddenReason({ el, ancestors }) {
  for (const n of [...ancestors, el]) {
    const p = n.props;
    if (p.hidden) return `<${n.tag}> has the hidden attribute`;
    if (p.style && (p.style.display === "none" || p.style.visibility === "hidden")) return `<${n.tag}> is hidden by style`;
    const tokens = String(p.className ?? "").split(/\s+/).filter(Boolean);
    for (const t of ["invisible", "sr-only", "opacity-0"]) {
      if (tokens.includes(t)) return `<${n.tag}> has class ${t}`;
    }
    if (tokens.includes("hidden") && !tokens.some((t) => SHOWN_AT_SOME_WIDTH.test(t))) return `<${n.tag}> has class hidden`;
    // Squeezed to nothing (usually together with overflow-hidden): present in the tree, not on the screen.
    for (const t of COLLAPSED) {
      if (tokens.includes(t)) return `<${n.tag}> has class ${t}`;
    }
  }
  return null;
}

/** Why a link cannot be clicked or tapped although it is drawn, or null when it can. */
export function unclickableReason({ el, ancestors }) {
  for (const n of [...ancestors, el]) {
    const p = n.props;
    if (p.inert) return `<${n.tag}> is inert`;
    if (p["aria-hidden"] === true || p["aria-hidden"] === "true") return `<${n.tag}> is aria-hidden`;
    if (p.style && p.style.pointerEvents === "none") return `<${n.tag}> ignores the pointer by style`;
    if (String(p.className ?? "").split(/\s+/).includes("pointer-events-none")) return `<${n.tag}> has class pointer-events-none`;
  }
  if (el.props.tabIndex === -1 || el.props.tabIndex === "-1") return "the link is out of the tab order";
  if (el.props.target !== undefined) return `the link opens in target ${el.props.target}`;
  return null;
}

/**
 * Elements carrying an inline style. The components under test style through classes only, so an
 * inline style (opacity, position, pointer-events ...) is something the class checks cannot see.
 */
export const inlineStyled = (nodes) => findAll(nodes, (n) => n.props.style !== undefined).map((hit) => `<${hit.el.tag}>`);

/** The rendered tree as plain data (handlers become the word "[function]"), for exact comparison. */
export function plain(nodes) {
  return nodes.map((n) => {
    if (typeof n === "string") return n;
    const props = {};
    for (const key of Object.keys(n.props).sort()) {
      const v = n.props[key];
      if (v === undefined) continue;
      props[key] = typeof v === "function" ? "[function]" : v;
    }
    return { tag: n.tag, props, children: plain(n.children) };
  });
}

/** Stand-ins shared by the component tests. */
export const iconStubs = new Proxy({}, { get: (_t, name) => (typeof name === "string" ? `icon-${name}` : undefined) });
export const cnStub = (...parts) => parts.flat(Infinity).filter((p) => typeof p === "string" && p).join(" ");
