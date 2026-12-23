const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { load, PAGE } = require("./load");

// Go on screen (DESIGN.md, "Go: the hour it happens"): one tap from every tab opens the household's emergencies,
// highest weight first; choosing one gives one order a screen, with "Can't find it" moving the step to the end,
// and a last screen of who to call and everyone's medications. Black in light and dark alike, with no motion.
// It reads the same go sheet the printed one does (goSheet), and saves nothing.

const open = (app, id) => { app.run(`S.go = ${id ? `goStart(${JSON.stringify(id)})` : "{ id: null }"}`); return app.run("viewGo(model())"); };
const buttons = html => [...html.matchAll(/<(button|a) [^>]*class="(go-btn[^"]*)"[^>]*>([^<]*)</g)].map(m => [m[2], m[3]]);
const segs = html => [...html.matchAll(/<i class="(\w*)"><\/i>/g)].map(m => m[1] || "-").join("");

test("the way in is in the header, on every tab, an everyday button that saves nothing", () => {
  const html = fs.readFileSync(PAGE, "utf8");
  const header = html.match(/<header class="top">[\s\S]*?<\/header>/)[0];
  assert.match(header, /<button type="button" class="btn ghost go-open" id="go-open" data-act="goOpen" aria-label="Leaving now: an emergency, one step at a time">Leaving now</);
  const app = load({ fixture: "tests/household" }), before = app.run("JSON.stringify([S.kits, S.items, S.plan, S.profile])");
  app.run(`ACT.goOpen(); ACT.goPick({ dataset: { id: "housefire" } }); ACT.goNext(); ACT.goSkip(); ACT.goClose()`);
  assert.equal(app.run("JSON.stringify([S.kits, S.items, S.plan, S.profile])"), before);
  assert.equal(app.run("S.go"), null);
});

test("the list is the household's emergencies, highest weight first, as 64px rows, and nothing else to do", () => {
  const app = load({ fixture: "tests/household" });
  const html = open(app);
  const rows = [...html.matchAll(/<button type="button" class="go-row" id="go-[^"]+" data-act="goPick" data-id="([^"]+)">/g)].map(m => m[1]);
  assert.deepEqual(rows, app.json("goSheet(model()).map(s => s.id)"), "the go sheet's own order: the score's weights");
  assert.ok(rows.length > 3);
  assert.ok(!rows.some(id => app.json(`!model().active.some(r => r.hz.id === ${JSON.stringify(id)})`)), "none that doesn't apply");
  assert.match(html, /<h2 class="go-h" id="go-title">Choose the emergency<\/h2>/);
  assert.deepEqual(buttons(html), [], "no other action");
});

test("a step screen: Close, the name, Step n of m, segments, one order, where to find it, then Done and Can't find it", () => {
  const app = load({ fixture: "tests/household" });
  const steps = app.json(`goSteps(goSheet(model()).find(s => s.id === "evacuation"))`);
  let html = open(app, "evacuation");
  assert.match(html, /role="dialog" aria-modal="true" aria-labelledby="go-title"/);
  assert.match(html, /<h2 class="go-h" id="go-title">Short-notice evacuation<\/h2><p class="go-n">Step 1 of (\d+)<\/p>/);
  assert.equal(+html.match(/Step 1 of (\d+)/)[1], steps.length + 1, "the steps, then who to call");
  assert.equal(segs(html), "c" + "-".repeat(steps.length), "current in glow, the rest not yet");
  assert.match(html, new RegExp(`<p class="go-do" id="go-do">${steps[0].do}</p>`));
  assert.match(html, /<p class="go-where">Hall closet go-bag/, "where the go-bag is");
  assert.deepEqual(buttons(html), [["go-btn main", "Done"], ["go-btn", "Can't find it"]]);
  assert.match(html, new RegExp(`<p class="go-next">Then: ${steps[1].do.replace(/'/g, "&#39;")}</p>`));
  app.run("ACT.goNext()");
  html = app.run("viewGo(model())");
  assert.equal(segs(html), "dc" + "-".repeat(steps.length - 1));
  assert.match(html, new RegExp(`<p class="go-past"><svg[^>]*>.*?</svg><span class="vh">Done: </span>${steps[0].do}</p>`));
});

test("a step with nothing to find has only Done: no house fire step sends anyone looking for things", () => {
  const app = load({ fixture: "tests/household" });
  const n = app.json(`goSteps(goSheet(model()).find(s => s.id === "housefire")).length`);
  for (let i = 0; i < n; i++) {
    const html = app.run(i ? "ACT.goNext(), viewGo(model())" : `(S.go = goStart("housefire"), viewGo(model()))`);
    const bs = buttons(html).map(b => b[1]);
    if (/id="go-do">Meet at your spot/.test(html)) assert.deepEqual(bs, ["Done", "Can't find it"], "the meeting place is a place to find");
    else assert.deepEqual(bs, ["Done"], html.match(/go-do" id="go-do">([^<]*)/)[1]);
  }
});

test("Can't find it moves on and lists the step again at the end, once; the last screen is who to call", () => {
  const app = load({ fixture: "tests/household" });
  app.run(`S.plan = { ...(S.plan || {}), contactName: "Aunt Rosa", contactPhone: "(541) 555-0199", meetNear: "The oak at the corner" }; HOUSEHOLD.plan = S.plan`);
  const steps = app.json(`goSteps(goSheet(model()).find(s => s.id === "evacuation"))`);
  open(app, "evacuation");
  app.run("ACT.goSkip()");
  let html = app.run("viewGo(model())");
  assert.match(html, new RegExp(`Step 2 of ${steps.length + 2}`), "the skipped step is counted again");
  assert.match(html, new RegExp(`<p class="go-past">Skipped: ${steps[0].do}</p>`));
  for (let i = 1; i < steps.length; i++) app.run("ACT.goNext()");
  html = app.run("viewGo(model())");
  assert.match(html, new RegExp(`<p class="go-do" id="go-do">${steps[0].do}</p>`), "back at the end");
  app.run("ACT.goSkip()");
  html = app.run("viewGo(model())");
  assert.match(html, /<p class="go-do" id="go-do">Call for help if needed<\/p>/, "skipped twice, it is let go");
  assert.match(html, new RegExp(`Step ${steps.length + 2} of ${steps.length + 2}`));
  assert.deepEqual(buttons(html), [["go-btn", "Call 911"], ["go-btn", "Call Aunt Rosa"], ["go-btn main", "Done"]]);
  assert.match(html, /href="tel:911"/);
  assert.match(html, /href="tel:5415550199"/);
  assert.match(html, /<p class="go-meet">Meet: The oak at the corner<\/p>/);
  assert.match(html, /<div class="go-meds"><p class="go-note">Medications<\/p><ul><li>/, "the household's medications");
  app.run("ACT.goClose()");
  assert.equal(app.run("S.go"), null);
});

test("a change saved mid-run (another device removes the go-bag) never moves or breaks the steps", () => {
  const app = load({ fixture: "tests/household" });
  const steps = app.json(`goSteps(goSheet(model()).find(s => s.id === "evacuation"))`);
  open(app, "evacuation");
  for (let i = 0; i < 4; i++) app.run("ACT.goNext()");
  app.run(`HOUSEHOLD.kits = HOUSEHOLD.kits.filter(k => k.type !== "go"); S.kits = HOUSEHOLD.kits; render()`);
  assert.ok(app.json(`goSteps(goSheet(model()).find(s => s.id === "evacuation")).length`) < steps.length, "the sheet itself did shrink");
  assert.match(app.run("viewGo(model())"), new RegExp(`id="go-do">${steps[4].do.replace(/'/g, "&#39;")}<`), "still the fifth step");
  for (let i = 4; i < steps.length; i++) app.run("ACT.goNext()");
  assert.match(app.run("viewGo(model())"), /id="go-do">Call for help if needed</, "and on to who to call");
});

test("an emergency with no steps written yet shows where its supplies are, then who to call", () => {
  const app = load({ fixture: "tests/household" });
  const id = app.json(`goSheet(model()).find(s => !s.written && goSteps(s).length)?.id`);
  assert.ok(id, "the household has one");
  const html = open(app, id);
  assert.match(html, /<p class="go-do" id="go-do">Get your supplies<\/p>/);
  assert.match(html, /Step 1 of 2/);
});

test("Go's look: its own black tokens, Figtree, no Fraunces, no motion, and the glow nowhere outside it", () => {
  const css = fs.readFileSync(PAGE, "utf8").match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.match(css, /#go \{ --go-ground: #000000; --go-ink: #F2F6F3; --go-ink-2: #A3B0AA; --go-glow: #BDF3A4; --go-rule: #2A302D;/);
  assert.equal(css.match(/#BDF3A4/gi).length, 1, "the glow is defined once, on #go");
  const goRules = css.split("\n").filter(l => /^(#go|\.go-(?!open|print))/.test(l)).join("\n");
  assert.ok(!/--f-display|Fraunces/.test(goRules), "no Fraunces in Go");
  assert.ok(!/var\(--(paper|card|ink|ink-2|brand|meter|accent)\)/.test(goRules), "no everyday color reaches Go");
  assert.match(css, /#go, #go \* \{ transition: none !important; animation: none !important; \}/);
  assert.match(css, /\.go-btn \{[^}]*min-height: 64px;[^}]*border-radius: 999px;[^}]*font-size: 1\.4rem; font-weight: 700;/);
  assert.match(css, /\.go-btn\.main \{ background: var\(--go-glow\); border-color: var\(--go-glow\); color: #000000; \}/);
  assert.match(css, /\.go-do \{ font-size: 2\.4rem; font-weight: 700; line-height: 1\.1;/);
  assert.match(css, /\.go-close \{[^}]*min-width: 64px; min-height: 64px;/);
  assert.match(css, /\.go-row \{[^}]*min-height: 64px;/);
});

test("Escape closes Go before anything else", () => {
  const src = fs.readFileSync(PAGE, "utf8");
  assert.match(src, /if \(e\.key !== "Escape"\) return;\n  if \(S\.go\) ACT\.goClose\(\);\n  else if/);
});
