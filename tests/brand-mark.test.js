// The logo (a go bag running out of an exit door) in the header, the browser tab and the icon files, and
// the kit figures: the bag, bin or car bag in the Kits line-up, filled from the bottom to that kit's score.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { dumpDom } = require("./phone");
const { load, PAGE, ROOT } = require("./load");
const { wrap } = require("../tools/page");

const html = fs.readFileSync(PAGE, "utf8");
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];

// How far a kit's figure is filled, as a percentage of its body, read from its SVG
const BODY = { go: 56, home: 50, car: 46 };
const fillOf = (svg, type) => { const m = svg.match(/<rect class="kf-a"[^>]* y="(-?[\d.]+)"[^>]* height="([\d.]+)"/); assert.ok(m, svg); assert.equal(Math.abs(m[1]), +m[2], "it fills from the floor up"); return Math.round(+m[2] / BODY[type] * 100); };

// The stand-in DOM hands back a fresh element on every lookup; this keeps one per selector, so a test
// can read what render() wrote, and lets the tab icon count its writes.
function keepElements(app) {
  app.run(`(() => {
    const q = document.querySelector, els = globalThis.__els = {};
    const icon = globalThis.__icon = { writes: [], href: "" };
    els['link[rel="icon"]'] = { set href(v) { icon.writes.push(v); icon.href = v; }, get href() { return icon.href; }, setAttribute(k, v) { if (k === "href") this.href = v; } };
    document.querySelector = s => els[s] ||= q(s);
  })()`);
}
const iconSvg = href => { assert.match(href, /^data:image\/svg\+xml,/); return decodeURIComponent(href.slice(href.indexOf(",") + 1)); };

test("a kit's figure fills to its score, clamps it, and never throws on a missing one", () => {
  const { run } = load();
  for (const type of Object.keys(BODY)) {
    const fill = s => fillOf(run(`kitFig("${type}", ${s}, 0)`), type);
    for (const s of [0, 34, 62, 75, 100]) assert.equal(fill(s), s, `${type} at ${s}`);
    assert.equal(fill(-5), 0); assert.equal(fill(140), 100);
    for (const s of ["NaN", "undefined", "null", "'abc'"]) assert.equal(fill(s), 0, s);
  }
  // Each type has its own shape, and a type the app doesn't know is drawn as a bag
  assert.equal(new Set(Object.keys(BODY).map(k => run(`kitFig("${k}", 0, 0)`))).size, 3);
  for (const odd of ["boat", "constructor", "__proto__"]) assert.equal(run(`kitFig("${odd}", 40, 0)`), run(`kitFig("go", 40, 0)`), odd);
});

test("colours come from classes, so dark mode recolours the figures, the lamp and the walk", () => {
  const { run } = load();
  for (const x of ['kitFig("go", 62, 0)', 'kitFig("home", 62, 0)', 'kitFig("car", 62, 0)', "LAMP", "NO_KIT", "DOOR", "walkBag(62)"])
    assert.doesNotMatch(run(x), /#[0-9a-f]{3,6}\b|rgb\(|(fill|stroke)="(?!none|url\()/i, x);
});

test("each kit in the line-up shows its own score, in its figure and its figures", () => {
  const app = load({ fixture: "tests/household" });
  app.run("S.loaded = true; render()");
  const M = app.json("(() => { const M = model(); return { overall: M.overall, kits: Object.fromEntries(Object.entries(M.kitRes).map(([k, r]) => [k, r.score])) }; })()");
  assert.ok(M.overall > 0 && M.overall < 100, "the standard household is partway");
  const cards = app.run("viewKits(model())").match(/<button class="tag"[\s\S]*?<\/button>/g) || [];
  assert.equal(cards.length, Object.keys(M.kits).length, "one per kit");
  assert.equal(cards.filter(c => c.includes('class="lamp"')).length, 1, "the lamp is over the open kit alone");
  const clips = new Set();
  for (const card of cards) {
    const id = card.match(/data-id="([^"]+)"/)[1], type = app.run(`S.kits.find(k => k.id === "${id}").type`);
    assert.ok(Math.abs(fillOf(card.match(/<svg class="kit-fig"[\s\S]*?<\/svg>/)[0], type) - M.kits[id]) <= 1, `kit ${id}`);
    assert.ok(card.includes(`aria-label="Readiness ${M.kits[id]} percent">${M.kits[id]}%<`), `kit ${id}'s score in words`);
    clips.add(card.match(/<clipPath id="([^"]+)"/)[1]);
  }
  assert.equal(clips.size, cards.length, "no two kits share a clip id");
});

test("the bag walks to the door: it stands at the score, with its ghost where the next step takes it", () => {
  const app = load({ fixture: "tests/household" }), at = () => [...app.run("viewOverview(model())").matchAll(/class="walk-bag( ghost)?" style="--at:([\d.]+)"/g)].map(m => [!!m[1], +m[2]]);
  const [now, gain] = app.json("(M => [M.overall, nextStep(M).gain])(model())");
  assert.deepEqual(at(), [[true, now + gain], [false, now]]);
  assert.match(app.run("viewOverview(model())"), new RegExp(`role="img" aria-label="Readiness ${now} out of 100"`));
  app.run("S.canWrite = false");
  assert.deepEqual(at(), [[false, now]], "no next step, no ghost");
});

test("the header and the tab show the logo, drawn once, whatever the score", () => {
  const app = load({ fixture: "tests/household" });
  keepElements(app);
  app.run("render()");
  const logo = app.run("LOGO"), header = () => app.run(`__els[".brand-mark"].innerHTML`);
  assert.equal(header(), logo, "before data loads");
  assert.equal(iconSvg(app.run("__icon.href")), logo);
  app.run("S.loaded = true; render()");
  const before = app.run("model().overall");
  app.run(`S.items.push({ id: "x-water", kitId: S.kits[0].id, name: "Water", category: "water", qty: 40, liters: 4 }); render()`);
  assert.notEqual(app.run("model().overall"), before, "the new item moves the score");
  assert.equal(header(), logo);
  assert.equal(app.run("__icon.writes.length"), 1, "the tab icon is written once");
});

test("the page has one tab icon", () => {
  assert.equal((html.match(/<link[^>]*rel="icon"/g) || []).length, 1);
  assert.equal((html.match(/<script/g) || []).length, 1, "the icon is drawn by the page's one script");
});

test("the site's icon files are the page's own logo", () => {
  const web = f => fs.readFileSync(path.join(ROOT, "web", f)), small = require("../tools/icons").svg();
  assert.equal(web("favicon.svg").toString(), small + "\n", "web/favicon.svg is out of date: run node tools/icons.js");
  // Both drawings are the same picture in the same colours. The cross is white on orange: a red cross on white is a protected emblem.
  const colours = svg => [...new Set(svg.match(/#[0-9a-f]{3,6}\b/gi).map(c => c.toUpperCase()))].sort();
  assert.deepEqual(colours(small), ["#00965A", "#0B2E23", "#FF6B2C", "#FFF"]);
  assert.deepEqual(colours(web("logo.svg").toString()), colours(small));
  for (const svg of [small, web("logo.svg").toString()]) assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#00965A"\/>/, "a standalone SVG on a green tile");
  // The drawn copies can't be compared without Chrome; check they are what their names say.
  const ico = web("favicon.ico"), png = web("apple-touch-icon.png"), PNG = "89504e470d0a1a0a";
  assert.deepEqual([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)], [0, 1, 2], "an .ico with two pictures");
  assert.deepEqual([ico[6], ico[22]], [32, 48]);
  for (const e of [6, 22]) assert.equal(ico.subarray(ico.readUInt32LE(e + 12), ico.readUInt32LE(e + 12) + 8).toString("hex"), PNG);
  assert.equal(png.subarray(0, 8).toString("hex"), PNG);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [180, 180]);
});

test("every fixture renders every tab with the logo in the header", () => {
  const scenarios = fs.readdirSync(path.join(ROOT, "fixtures"), { recursive: true })
    .filter(f => f.endsWith(".json")).map(f => path.join("fixtures", f.slice(0, -5)));
  for (const name of ["tests/household", ...scenarios]) {
    const app = load({ fixture: name });
    keepElements(app);
    app.run("syncDraft(); S.loaded = true");
    for (const v of app.json("VIEWS")) assert.doesNotThrow(() => app.run(`S.view = "${v}"; render()`), `${name} ${v}`);
    assert.equal(app.run(`__els[".brand-mark"].innerHTML`), app.run("LOGO"), name);
  }
});

test("one orange: it is the meter's, and green carries everything else", () => {
  const decl = name => [...css.matchAll(new RegExp(`--${name}:\\s*([^;]+);`, "g"))].map(m => m[1].trim().toUpperCase());
  assert.deepEqual(decl("brand"), ["#14332A", "#E8E0CF", "#E8E0CF"], "light, then both dark blocks");
  assert.deepEqual(decl("meter"), ["#D9602E", "#D9602E", "#D9602E"], "persimmon, as DESIGN.md has it");
  assert.equal((css.match(/#D9602E/gi) || []).length, 3, "the orange is written nowhere but --meter");
  assert.doesNotMatch(css, /--brand-(track|tint|deep)|--f-(display|mark)|Fraunces|Inter/, "what the last look used is gone");
});

// The wordmark (PR #91, the founder's pick E): "Go [logo] Bag", with the logo between the words. The
// heading still reads "Go Bag" to a screen reader.
test("the header reads Go Bag with the logo between the words", () => {
  const h1 = html.match(/<div class="brand"><h1>([\s\S]*?)<\/h1><\/div>/);
  assert.ok(h1, "the brand holds one h1");
  const parts = h1[1].match(/<span[^>]*>[^<]*<\/span>/g);
  assert.deepEqual(parts, ['<span class="go">Go</span>', '<span class="brand-mark" aria-hidden="true"></span>', "<span>Bag</span>"], "Go, the logo, Bag");
  assert.equal(h1[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(), "Go Bag", "the heading's text is Go Bag");
  assert.match(html.match(/<title>([^<]*)<\/title>/)[1], /^Go Bag$/);
});

// In a real browser: the stand-in DOM finds a link anywhere and lays nothing out, so where the icon
// link sits and how much room a kit name gets can only be seen in Chrome.
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (fs.existsSync(mac)) return mac;
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    try { return execFileSync("which", [name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch (_) {}
  }
  return null;
}
const chrome = findChrome();
// CI must have Chrome; a laptop without it skips these.
const needsChrome = { skip: !chrome && !process.env.CI && "needs Chrome", timeout: 60000 };

// Loads the page wrapped the way claude.ai wraps it (its markup lands in <body>), with `fixture`, on
// the Kits tab in headless Chrome `width` pixels wide, and returns what `probe` returns once it has
// settled. The web font is left out, so the test makes no network calls.
function inChrome(fixture, width, probe, extraHead) {
  assert.ok(chrome, "no Chrome found: install it or set CHROME");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "go-bag-mark-"));
  try {
    const page = wrap(undefined, fixture, extraHead).replace(/<link[^>]*fonts\.g[^>]*>/g, "").replace(/<\/body>/,
      `<script>addEventListener("load", () => setTimeout(() => { const p = document.createElement("pre"); p.id = "probe";`
      + ` p.textContent = encodeURIComponent(JSON.stringify((${probe})())); document.body.append(p); }, 500));</script></body>`);
    fs.writeFileSync(path.join(dir, "index.html"), page);
    const out = dumpDom(`file://${path.join(dir, "index.html")}#kits`, dir, { bin: chrome, timeout: 45000,
      flags: ["--hide-scrollbars", ...(process.platform === "linux" ? ["--no-sandbox"] : []), `--window-size=${width},900`] });
    const m = out.match(/<pre id="probe">([^<]*)<\/pre>/);
    assert.ok(m, "the page settled and the probe ran");
    return JSON.parse(decodeURIComponent(m[1]));
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
}

test("in Chrome, the tab icon link sits in <head>, where browsers read it, and is the logo", needsChrome, () => {
  const got = inChrome("tests/household", 1440, () => {
    const links = [...document.querySelectorAll('link[rel~="icon"]')];
    return { inHead: links.map(l => l.parentNode === document.head), href: links[0] && links[0].getAttribute("href") };
  });
  assert.deepEqual(got.inHead, [true], "one icon link, in <head>");
  assert.equal(iconSvg(got.href), load().run("LOGO"));
});

test("in Chrome, with the Vercel build's icon link already in <head>, that one is kept and it is the only one", needsChrome, () => {
  const got = inChrome("tests/household", 1440, () => {
    const links = [...document.querySelectorAll('link[rel~="icon"]')];
    return { inHead: links.map(l => l.parentNode === document.head), href: links[0] && links[0].getAttribute("href"), touch: !!document.querySelector('head > link[rel="apple-touch-icon"]') };
  }, require("../tools/build-web").ICON_LINKS);
  assert.deepEqual(got.inHead, [true], "one icon link, in <head>: the page's own empty one is gone");
  assert.equal(iconSvg(got.href), load().run("LOGO"));
  assert.ok(got.touch, "the home-screen icon is left alone");
});

for (const fixture of ["tests/household", "fixtures/empty-and-one/big-household"]) {
  for (const width of [500, 1440]) {
    test(`in Chrome, each kit stands on the floor over its own name and score, inside its place in the line-up (${fixture}, ${width}px)`, needsChrome, () => {
      const got = inChrome(fixture, width, () => {
        const box = el => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
        const room = document.querySelector(".lineup"), bottom = box(room).b, probe = room.appendChild(document.createElement("div"));
        probe.style.cssText = "position: absolute; height: var(--fl)"; const floor = bottom - probe.getBoundingClientRect().height; probe.remove();
        return { floor, cards: [...document.querySelectorAll(".tag[data-id]")].map(t => ({ card: box(t), name: box(t.querySelector("b")), fig: box(t.querySelector(".kf-b")), pct: box(t.querySelector(".tag-pct")) })) };
      });
      assert.ok(got.cards.length > 0, "the Kits tab shows its kits");
      for (const { card, name, fig, pct } of got.cards) {
        assert.ok(fig.l >= card.l && fig.r <= card.r && fig.t >= card.t, "the figure sits inside its place");
        assert.ok(Math.abs(fig.b - got.floor) <= 2, `it stands on the floor (${fig.b}, ${got.floor})`);
        assert.ok(name.t >= fig.b && pct.t >= name.b - 1 && pct.b <= card.b, "its name, then its score, under it");
        assert.ok(name.l >= card.l && name.r <= card.r, "the name keeps to its own place");
      }
    });
  }
}

// Text on the brand colour (the tab count badge) must read at WCAG AA, 4.5:1, in light mode and in
// both dark blocks. Each dark block falls back to the light value for any token it doesn't set.
test("text on the brand colour is at least 4.5:1 in every theme", () => {
  const block = re => { const m = css.match(re); assert.ok(m, `token block ${re}`); return m[1]; };
  const tokens = src => Object.fromEntries([...src.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]));
  const light = tokens(block(/(?:^|\n):root\s*\{([\s\S]*?)\n\}/));
  const themes = {
    light,
    "prefers-color-scheme dark": { ...light, ...tokens(block(/:root:not\(\[data-theme="light"\]\)\s*\{([\s\S]*?)\}/)) },
    'data-theme="dark"': { ...light, ...tokens(block(/:root\[data-theme="dark"\]\s*\{([\s\S]*?)\}/)) },
  };
  const lum = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

  const badge = css.match(/nav\.tabs \.tab-n\s*\{[^}]*\}/)[0];
  assert.match(badge, /background:\s*var\(--brand\)/, "the badge sits on the brand colour");
  assert.match(badge, /[^-]color:\s*var\(--brand-ink\)/, "the badge's text is --brand-ink");
  for (const [name, t] of Object.entries(themes)) {
    assert.ok(t.brand && t["brand-ink"], `${name} has --brand and --brand-ink`);
    const ratio = contrast(t.brand, t["brand-ink"]);
    assert.ok(ratio >= 4.5, `${name}: ${t["brand-ink"]} on ${t.brand} is ${ratio.toFixed(2)}:1`);
  }
});
