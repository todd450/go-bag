// The public demo at /demo (tools/demo.js): the app, unchanged, on a made-up household kept in the visitor's tab.
// It must never sign anyone in, reach the family's data or spend a Claude call, and it must look good to a stranger.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { render, dated, needsAccount } = require("../tools/demo");
const { load, PAGE, ROOT } = require("./load");
const { chrome, dumpDom } = require("./phone");

const RAW = JSON.parse(fs.readFileSync(path.join(ROOT, "web", "demo.json"), "utf8"));
const page = fs.readFileSync(PAGE, "utf8");
const html = render();
function demo(now = new Date()) {
  const app = load();
  app.run(`(f => { for (const k of HOUSEHOLD_DOCS) S[k] = f[k] || null; S.kits = f.kits; S.items = f.items; syncDraft(); })(${JSON.stringify(dated(RAW, now))})`);
  return app;
}

test("the demo is the app's own page, with nothing that signs in, saves or calls out", () => {
  const served = render({ core: '<script src="/core.js?v=1"></script>' });
  assert.ok(served.includes(page), "the page is copied unchanged");
  const added = served.replace(page, "");
  for (const word of ["supabase", "GO_BAG_CONFIG", "signin.js", "runtime.js", "fetch(", "/api/", "localStorage"]) assert.ok(!added.includes(word), `no ${word}`);
  assert.deepEqual([...added.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]), ["/core.js?v=1"], "the core is its only script file");
  assert.ok(added.includes('<meta name="robots" content="noindex">'), "search engines list the landing, not the demo");
});

test("the bar says it is a made-up family, that nothing is saved, and links to a new account", () => {
  const bar = html.match(/<aside class="demo-bar"[\s\S]*?<\/aside>/)[0];
  assert.match(bar, /made-up family/); assert.match(bar, /Nothing is saved once you leave/);
  assert.ok(bar.includes('href="/app?start=new"'));
});

test("the household is partway ready, with a next step worth taking and one thing expired, whenever it is opened", () => {
  const app = demo(), M = app.json("(() => { const M = model(); return { overall: M.overall, exp: M.exp.map(x => x.st), kits: Object.values(M.kitRes).map(r => r.score) }; })()");
  assert.ok(M.overall >= 40 && M.overall < 75, `Partway, not ${M.overall}`);
  assert.ok(M.kits.every(s => s > 0), "no empty kit");
  assert.deepEqual([...new Set(M.exp)].sort(), ["expired", "soon"], "one of each to show");
  assert.ok(app.json("nextStep(model())").gain >= 5, "the next step is worth points");
  for (const v of app.json("VIEWS")) assert.doesNotThrow(() => app.run(`S.view = "${v}"; render()`), v);
});

test("every item sits in one of its kits, under a category and an essential the app knows", () => {
  const app = demo(), cats = app.json("Object.keys(CATS)"), kits = RAW.kits.map(k => k.id);
  for (const i of RAW.items) {
    assert.ok(kits.includes(i.kitId) && cats.includes(i.category), i.name);
    if (i.essential) assert.ok(app.run(`essentialOk(${JSON.stringify(i.category)}, ${JSON.stringify(i.essential)})`), `${i.name}: ${i.essential}`);
  }
  assert.equal(new Set(RAW.items.map(i => i.id)).size, RAW.items.length, "ids are unique");
  assert.match(RAW.plan.contactPhone, /^\d{3}-555-01\d\d$/, "a phone number reserved for fiction");
});

test("dates count from the visit, across a year end and from the last day of a month", () => {
  const f = { hazards: { assessedAgo: 2 }, kits: [{ id: "k", checkedAgo: 1 }], items: [{ id: "a", expiresIn: 1 }, { id: "b", expiresIn: -2 }, { id: "c" }] };
  const months = now => dated(f, now).items.map(i => i.expires);
  assert.deepEqual(months(new Date(2027, 0, 31)), ["2027-02", "2026-11", undefined]);
  assert.deepEqual(months(new Date(2026, 11, 22)), ["2027-01", "2026-10", undefined]);
  const now = new Date(2027, 0, 31), d = dated(f, now);
  assert.equal(d.hazards.assessedAt, now.getTime() - 2 * 864e5); assert.equal(d.kits[0].checkedAt, now.getTime() - 864e5);
  assert.ok(!/assessedAgo|checkedAgo|expiresIn/.test(JSON.stringify(d)), "none of the demo's own fields reach the app");
});

test("a button that needs Claude says so and goes no further; every other button is left alone", () => {
  let handler, capture; const said = [];
  vm.runInNewContext(`(${needsAccount})()`, { document: { addEventListener: (t, fn, c) => { handler = fn; capture = c; } }, window: { toast: m => said.push(m) } });
  assert.equal(capture, true, "ahead of the page's own handler");
  const tap = act => { let stopped = 0; handler({ target: { closest: q => (act && q === "[data-act]" ? { dataset: { act } } : null) }, preventDefault() {}, stopPropagation() { stopped++; } }); return stopped; };
  for (const act of ["pickPhotos", "readTray", "hzCheck", "rvRun"]) {
    assert.ok(page.includes(`data-act="${act}"`), `${act} is still a button of the page's`);
    assert.equal(tap(act), 1, act);
  }
  assert.equal(said.length, 4); assert.ok(said.every(m => /your own account/.test(m)));
  assert.equal(tap("shopAdd"), 0); assert.equal(tap(""), 0); assert.equal(said.length, 4);
});

test("in a browser it opens on the household, and taking the next step raises the score", { skip: !chrome && "no Chrome found (set CHROME)" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "go-bag-demo-"));
  try {
    const probe = `<script>addEventListener("load", () => setTimeout(async () => {
      window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 16); // --dump-dom's clock draws no frames
      const bag = () => { const r = document.querySelector(".walk-bag:not(.ghost)").getBoundingClientRect(); return r.left; };
      const out = { bagBefore: bag(), before: model().overall, text: document.querySelector("#v-overview").textContent };
      const wait = () => new Promise(r => setTimeout(r, 200));
      document.querySelector('[data-act="shopAdd"]').click(); await wait();
      const line = shopItems()[0]; out.line = !!line;
      await db.doc("items/new").set(itemFromShop(line, "home")); await wait();
      out.after = model().overall; await new Promise(r => setTimeout(r, 900)); out.bagAfter = bag(); out.wide = document.documentElement.scrollWidth - innerWidth;
      out.head = document.querySelector('.top').getBoundingClientRect().left;
      S.view = "kits"; render(); document.querySelector('[data-act="pickPhotos"]').click(); await wait();
      out.toast = document.querySelector("#toast-msg").textContent;
      const link = document.querySelector(".demo-bar a"), seen = () => getComputedStyle(link).visibility;
      out.bar = [seen()];
      document.querySelector("#go-open").click(); document.querySelector(".go-row").click(); out.bar.push(seen());
      for (let n = 0; n < 40 && !document.querySelector('#go a[href="tel:911"]'); n++) document.querySelector("#go-main").click();
      let dialled = null; addEventListener("click", e => { dialled = !e.defaultPrevented; e.preventDefault(); });
      document.querySelector('#go a[href="tel:911"]').click(); await wait();
      out.dialled = dialled; out.call = document.querySelector("#toast-msg").textContent;
      const t = document.querySelector(".toast").getBoundingClientRect();
      out.over = !!document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2)?.closest(".toast");
      document.body.dataset.out = encodeURIComponent(JSON.stringify(out));
    }, 300));</script>`;
    fs.writeFileSync(path.join(dir, "demo.html"), html.replace(/<link\b[^>]*>/g, "").replace(/<\/body><\/html>\s*$/, () => probe + "</body></html>"));
    const m = dumpDom(`file://${path.join(dir, "demo.html")}`, dir, { flags: ["--host-resolver-rules=MAP * ~NOTFOUND"] }).match(/data-out="([^"]*)"/);
    assert.ok(m, "the demo reported nothing");
    const out = JSON.parse(decodeURIComponent(m[1]));
    assert.ok(out.line, "the next step went on the shopping list");
    assert.ok(out.after > out.before, `${out.before} to ${out.after}`);
    assert.ok(out.wide <= 0, "nothing scrolls sideways");
    assert.equal(out.head, 0, "the header reaches the edge of the screen");
    assert.ok(out.bagAfter > out.bagBefore + 3, `the bag walked nearer the door (${out.bagBefore} to ${out.bagAfter})`);
    assert.match(out.text, /CPR & airway/); assert.doesNotMatch(out.text, /cpr & airway/);
    assert.match(out.toast, /your own account/);
    assert.deepEqual(out.bar, ["visible", "hidden"], "the bar's link can't take focus behind Go");
    assert.equal(out.dialled, null, "the demo dials nobody"); assert.match(out.call, /dial 911 on your phone/);
    assert.ok(out.over, "the message shows over Go");
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
});
