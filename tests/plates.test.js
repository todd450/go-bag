const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { load, PAGE } = require("./load");

// Status plates (DESIGN.md, Status plates): one plate per checklist line on a kit's Readiness row, a badge on
// each flat-lay item, and one next-step plate in the Next best step panel. A plate's form and color say whether
// a line counts; working it out scores the kit once more without the items expiring soon, and changes no score.

// A month from now, so an item dated then is expiring soon (under 90 days) and never expired.
const soon = (() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })();
const later = `${new Date().getFullYear() + 3}-01`;
const lines = (app, kit) => app.json(`(() => { const k = S.kits.find(k => k.id === ${JSON.stringify(kit)}); return kitLines(k, model().kitRes[k.id]); })()`);
const st = (ls, cat, essential) => ls.find(l => l.cat === cat && (essential == null || l.essential === essential))?.st;

test("each line is packed, expiring, short, expired or to get, as DESIGN.md defines them", () => {
  const app = load({ fixture: "tests/household" });
  app.run(`S.items.push(
    { id: "w1", kitId: "go", name: "Water", category: "water", qty: 1, liters: 100, expires: ${JSON.stringify(soon)} },
    { id: "f1", kitId: "go", name: "Bars", category: "food", qty: 1, kcal: 1e6, expires: ${JSON.stringify(later)} },
    { id: "f2", kitId: "go", name: "Old bars", category: "food", qty: 1, kcal: 1e6, expires: ${JSON.stringify(soon)} },
    { id: "r1", kitId: "go", name: "Radio", category: "communication", qty: 1, essential: "radio", expires: "2020-01" },
    { id: "c1", kitId: "go", name: "Cash", category: "documents", qty: 1, essential: "cash", expires: ${JSON.stringify(soon)} },
    { id: "d1", kitId: "go", name: "ID copies", category: "documents", qty: 1, essential: "id_copies" })`);
  const ls = lines(app, "go");
  assert.equal(st(ls, "first_aid"), "packed", "a first-aid kit with no date covers its line");
  assert.equal(st(ls, "food"), "packed", "covered by food with years left; the extra that expires soon changes nothing");
  assert.equal(st(ls, "water"), "soon", "covered only by water that expires within 90 days");
  assert.equal(st(ls, "light"), "short", "two headlamps are part of what the household needs");
  assert.equal(st(ls, "communication", "radio"), "expired", "nothing in date covers it, and an expired radio is on it");
  assert.equal(st(ls, "communication", "whistle"), "get");
  assert.equal(st(ls, "documents", "cash"), "soon", "an essential is one line of its own");
  assert.equal(st(ls, "documents", "id_copies"), "packed");
  // An expired item that is on no line (untagged ibuprofen) marks nothing expired
  assert.equal(st(ls, "medications", "pain_reliever"), "get");
});

test("water part-covered by an item expiring soon is short, and in-date water that covers it makes it packed", () => {
  const app = load({ fixture: "tests/household" });
  app.run(`S.items.push({ id: "w1", kitId: "go", name: "Water", category: "water", qty: 1, liters: 1, expires: ${JSON.stringify(soon)} })`);
  assert.equal(st(lines(app, "go"), "water"), "short");
  app.run(`S.items.push({ id: "w2", kitId: "go", name: "Water", category: "water", qty: 1, liters: 100 })`);
  assert.equal(st(lines(app, "go"), "water"), "packed", "in-date water alone covers it");
});

test("one line per counted category and per named essential, in the strip's order, and no score moves", () => {
  for (const fixture of ["tests/household", "fixtures/data-and-account-shapes/essential-tags", "fixtures/empty-and-one/one-person", "fixtures/empty-and-one/big-household"]) {
    const app = load({ fixture });
    const before = app.json(`(() => { const M = model(); return [M.overall, Object.values(M.kitRes).map(r => r.score)]; })()`);
    for (const id of app.json("S.kits.map(k => k.id)")) {
      const ls = lines(app, id), rows = app.json(`model().kitRes[${JSON.stringify(id)}].rows.map(r => r.ess ? r.ess.length : 1)`);
      assert.equal(ls.length, rows.reduce((a, n) => a + n, 0), `${fixture} ${id}`);
      const order = app.json("LINE_ORDER"), at = ls.map(l => order.indexOf(l.st));
      assert.ok(at.every(i => i >= 0) && at.every((x, i) => !i || at[i - 1] <= x), `${fixture} ${id}: ${ls.map(l => l.st)}`);
    }
    assert.deepEqual(app.json(`(() => { const M = model(); return [M.overall, Object.values(M.kitRes).map(r => r.score)]; })()`), before, fixture);
  }
});

test("a strip collapses packed plates first, then the gaps that don't fit, so a packed plate never hides a gap", () => {
  const { stripFit } = require("../core.js");
  assert.deepEqual(stripFit(3, 4, 11), { gaps: 3, packed: 4, more: 0, packedCount: false }, "all of it fits");
  assert.deepEqual(stripFit(5, 8, 11), { gaps: 5, packed: 0, more: 0, packedCount: true }, "packed become one count");
  assert.deepEqual(stripFit(20, 3, 11), { gaps: 7, packed: 0, more: 13, packedCount: true }, "then the rest of the gaps");
  assert.deepEqual(stripFit(20, 0, 11), { gaps: 9, packed: 0, more: 11, packedCount: false }, "no packed count with none packed");
  for (let g = 0; g < 30; g++) for (let p = 0; p < 30; p++) for (const cap of [6, 9, 11, 16, 30]) {
    const f = stripFit(g, p, cap);
    assert.ok(!f.packed || f.gaps === g, "packed plates show only when every gap does");
    assert.equal(f.gaps + f.more, g, "every gap is shown or counted");
  }
});

test("Readiness: each kit row has its strip, every plate named, and the only next-step plate is in the panel", () => {
  const app = load({ fixture: "tests/household" });
  app.run(`S.canWrite = true; S.view = "overview"`);
  const html = app.run("viewOverview(model())");
  const strips = [...html.matchAll(/<div class="strip" data-gaps="(\d+)" data-packed="(\d+)">([\s\S]*?)<\/div>/g)];
  assert.equal(strips.length, 3, "one strip per kit");
  for (const [, g, p, body] of strips) {
    const plates = [...body.matchAll(/<span class="plate (\w+) p28" role="img" aria-label="([^"]+)">/g)];
    assert.equal(plates.length, +g + +p);
    for (const [, s, label] of plates) assert.match(label, /^.+: (packed|expiring soon|short|expired|to get)$/, s);
    assert.ok(!body.includes("plate next"), "a strip shows the next step's line as it otherwise would be");
  }
  assert.equal(html.match(/class="plate next/g)?.length, 1, "one next-step plate on the screen");
  assert.match(html, /id="next-step" aria-labelledby="next-h"><span class="plate next p40" role="img" aria-label="CPR &amp; airway: next step">/);
});

test("a next step that isn't a gap (add a kit, finish the plan) has no plate", () => {
  const app = load({ fixture: "tests/household" });
  app.run(`S.canWrite = true; S.kits = []; S.items = []`);
  assert.doesNotMatch(app.run("viewOverview(model())"), /class="plate/);
});

test("a flat-lay item takes its own status, said in its button's label or, for a viewer, its plate's", () => {
  const app = load({ fixture: "tests/household" });
  app.run(`S.items.push(
    { id: "a", kitId: "go", name: "Radio A", category: "communication", qty: 1, essential: "radio" },
    { id: "b", kitId: "go", name: "Mystery", category: "communication", qty: 1 },
    { id: "c", kitId: "go", name: "Kazoo", category: "communication", qty: 1, essential: "none" },
    { id: "d", kitId: "go", name: "Cash", category: "documents", qty: 1, essential: "cash", expires: ${JSON.stringify(soon)} })`);
  const tile = (id, w) => app.run(`S.canWrite = ${w}; (() => { const k = S.kits.find(k => k.id === "go"), v = itemValues(k, model().kitRes.go);
    return flTile(S.items.find(i => i.id === ${JSON.stringify(id)}), itemStatus(S.items.find(i => i.id === ${JSON.stringify(id)}), v[${JSON.stringify(id)}])); })()`);
  const want = { i4: ["packed", "First-aid kit"], i7: ["expired", "Old ibuprofen"], a: ["packed", "Radio A"], b: ["uncounted", "Mystery"], c: ["none", "Kazoo"], d: ["soon", "Cash"] };
  const words = { packed: "packed", expired: "expired", uncounted: "doesn't count yet", none: "doesn't count", soon: "expiring soon" };
  for (const [id, [s, name]] of Object.entries(want)) {
    const ed = tile(id, true), view = tile(id, false), said = `${name}, ${words[s]}`;
    assert.match(ed, new RegExp(`<span class="plate ${s} p48" aria-hidden="true">`), `${id} for an editor`);
    assert.ok(ed.includes(`aria-label="${said.replace(/'/g, "&#39;")}, edit"`) || ed.includes(`aria-label="${said}, edit"`), `${id}: ${ed.match(/aria-label="[^"]*"/)[0]}`);
    assert.match(view, new RegExp(`<span class="plate ${s} p48" role="img" aria-label="${name}: ${words[s].replace(/'/g, "(&#39;|')")}">`), `${id} for a viewer`);
  }
});

test("plates follow DESIGN.md: radius a quarter of the side, 1.5px edges, 2px for the next step, and never persimmon", () => {
  const css = fs.readFileSync(PAGE, "utf8").match(/<style>([\s\S]*?)<\/style>/)[1];
  const rules = css.split("\n").filter(l => /^\s*\.plate\b/.test(l)).join("\n");
  assert.match(rules, /\.plate \{[^}]*width: 28px; height: 28px; border: 1\.5px solid var\(--ink-2\); border-radius: 7px;/);
  for (const [s, r] of [[40, 10], [48, 12], [20, 5]]) assert.match(rules, new RegExp(`\\.plate\\.p${s} \\{ width: ${s}px; height: ${s}px; border-radius: ${r}px; \\}`));
  assert.match(rules, /\.plate\.next \{ border: 2px solid var\(--brand\); color: var\(--brand\); \}/);
  assert.match(rules, /\.plate\.get, \.plate\.uncounted, \.plate\.none \{ border-style: dashed; \}/);
  assert.match(rules, /\.plate \.ic \{ width: 60%; height: 60%; stroke-width: 1\.7; \}/);
  assert.match(rules, /\.plate\.p20 \.ic \{ stroke-width: 2\.4; \}/);
  assert.doesNotMatch(rules, /--meter|--bad[^)]*\)[^}]*\.plate\.(get|short)/, "plates show status, not progress");
});

test("an expired item is on one line only: with two people's prescriptions, one expired bottle marks one line expired", () => {
  const app = load({ fixture: "tests/household" });
  app.run(`S.profile.members[0].conditions = ["diabetes"];
    S.items.push({ id: "rx", kitId: "go", name: "Old insulin", category: "medications", qty: 1, essential: "prescriptions", expires: "2020-01" })`);
  const rx = lines(app, "go").filter(l => l.essential === "prescriptions");
  assert.equal(rx.length, 2, "one line per person on daily medication");
  assert.deepEqual(rx.map(l => l.st).sort(), ["expired", "get"]);
  app.run(`S.items.push({ id: "rx2", kitId: "go", name: "Old pills", category: "medications", qty: 1, essential: "prescriptions", expires: "2020-01" })`);
  assert.deepEqual(lines(app, "go").filter(l => l.essential === "prescriptions").map(l => l.st), ["expired", "expired"]);
});

test("a tap on a kit's strip opens the kit: nothing in the strip takes it from the row's button", () => {
  const css = fs.readFileSync(PAGE, "utf8").match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.match(css, /\.kit-row \.strip \{ pointer-events: none;/);
});
