// The printed go sheet (rung 8 in docs/eleven-stars.md, issue #192): a page for each emergency that applies, its steps
// from GO_STEPS in core.js filled in with the household's own kits, plan and medications (DESIGN.md, "Go: the hour it
// happens", Print).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { load, PAGE } = require("./load");
const core = require("../core.js");

const FULL = "fixtures/data-and-account-shapes/full-plan";
const sheet = json => json("goSheet(model())");
const page = (json, id) => sheet(json).find(p => p.id === id);
const steps = (json, id) => page(json, id).steps.map(s => s.do);

// Every word an order starts with, so a new step that doesn't start with a verb is noticed in review.
const VERBS = new Set(["Pull", "Pack", "Send", "Rinse", "Bring", "Call", "Check", "Chew", "Clear", "Close", "Cover", "Cushion", "Dress", "Drink", "Drop", "Feel", "Find", "Follow", "Get",
  "Give", "Go", "Grab", "Keep", "Leave", "Lie", "Listen", "Meet", "Move", "Open", "Press", "Push", "Put", "Recheck", "Refill", "Repeat", "Rest", "Run",
  "Seal", "Sit", "Smell", "Spray", "Start", "Stay", "Take", "Text", "Tie", "Time", "Turn", "Unlock", "Unplug", "Use", "Wake", "Wash", "Watch", "Wear"]);

test("every step is one order: verb first, six words or fewer, no full stop", () => {
  for (const [id, list] of Object.entries(core.GO_STEPS)) for (const [act, , note = ""] of list) {
    // A kit's type stands for its name, so it counts as one word (DESIGN.md, Go's Words)
    const words = act.replace(/\{(go|home|car)\}/g, "KIT").split(/\s+/);
    assert.ok(words.length <= 6, `${id}: "${act}" has ${words.length} words`);
    assert.ok(VERBS.has(words[0].replace(/,$/, "")), `${id}: "${act}" starts with a verb`);
    assert.doesNotMatch(act, /\.$/, `${id}: "${act}" has no full stop`);
    assert.ok(!note || /[.?!]$/.test(note), `${id}: the note "${note}" is a sentence`);
  }
});

test("every disaster, every health emergency with a first action, and carbon monoxide has 3 to 7 steps", () => {
  const ids = Object.keys(core.GO_STEPS);
  for (const id of ids) assert.ok(core.HZ[id], `${id} is an emergency`);
  const want = [...core.HAZARDS.filter(h => !h.group).map(h => h.id),
    "injury", "heartattack", "cardiac", "poison", "overdose", "anaphylaxis", "seizure", "lowsugar", "co"];
  assert.deepEqual([...ids].sort(), [...want].sort());
  for (const [id, list] of Object.entries(core.GO_STEPS)) assert.ok(list.length >= 3 && list.length <= 7, `${id} has ${list.length} steps`);
  // Where to find it is one of the kinds goWhere knows
  const kinds = /^(kit:(go|home|car)|meds|pets|mobile|plan:(meetNear|meetFar|destination|shutGas|shutWater|shutPower)|contact|cat:\w+(\/\w+)?|ess:\w+)?$/;
  for (const [id, list] of Object.entries(core.GO_STEPS)) for (const [act, find = ""] of list) {
    assert.match(find, kinds, `${id}: "${act}" finds ${find}`);
    const [cat, want] = find.slice(4).split("/");
    if (find.startsWith("cat:")) assert.ok(core.CATS[cat], `${id}: ${find} is a category`);
    if (want) assert.ok(core.GO_WANT[want], `${id}: ${find} names a thing GO_WANT knows`);
    if (find.startsWith("ess:")) assert.ok(Object.values(core.ESSENTIALS).flat().some(e => e.id === find.slice(4)), `${id}: ${find} is an essential`);
  }
});

test("there is a page for each emergency that applies, most weight first, and none for the rest", () => {
  const { json, run } = load({ fixture: "tests/household" });
  const want = json(`model().active.map((r, i) => [r, i]).sort((a, b) => b[0].wt - a[0].wt || a[1] - b[1]).map(([r]) => r.hz.id)`);
  assert.deepEqual(sheet(json).map(p => p.id), want);
  assert.equal(want[0], "anaphylaxis"); // a child with a severe allergy: high and life-threatening
  for (const id of ["earthquake", "asthma", "seizure"]) assert.ok(!want.includes(id), `${id} doesn't apply`);
  run(`S.hazards.levels = { earthquake: "high" }`);
  assert.ok(sheet(json).some(p => p.id === "earthquake"), "rated likely, the earthquake gets its page");
});

test("a house fire or carbon monoxide never sends anyone back for things", () => {
  const { json } = load({ fixture: FULL });
  for (const id of ["housefire", "co"]) {
    const list = core.GO_STEPS[id];
    assert.ok(list.every(([, find = ""]) => !/^(kit|meds|pets|cat|ess):?/.test(find)), `${id} fetches nothing`);
    assert.match(list[0][0], /get out|outside/i);
  }
  assert.deepEqual(steps(json, "housefire").slice(0, 4), ["Wake everyone and get out", "Stay low under the smoke", "Feel each door before opening it", "Leave everything behind"]);
});

test("a kit step names the household's kits and where they are kept, and drops out when there is no such kit", () => {
  const { json, run } = load({ fixture: FULL });
  const grab = () => page(json, "evacuation").steps.find(s => s.do.startsWith("Grab"));
  assert.deepEqual(grab(), { do: "Grab the go-bags", text: "Hall closet go-bag (Hall closet) · Kids' go-bag (Kids' room)", note: "" });
  run(`S.kits = S.kits.filter(k => k.id !== "go2")`);
  assert.equal(grab().do, "Grab the go-bag");
  assert.ok(steps(json, "evacuation").includes("Take the car with its vehicle kit"));
  run(`S.kits = S.kits.filter(k => k.type !== "car")`);
  assert.ok(!steps(json, "evacuation").includes("Take the car with its vehicle kit"), "no vehicle kit, no step");
  run(`S.kits = S.kits.filter(k => k.type !== "go")`);
  assert.equal(grab(), undefined, "no go-bag, no step");
});

test("pets, medications and a mobile home add their steps only when they apply", () => {
  const { json, run } = load({ fixture: FULL });
  assert.equal(page(json, "evacuation").steps.find(s => s.do === "Bring the pets").text, "Dog");
  run(`S.profile.pets = [{ kind: "Cat", count: 2 }]`);
  assert.equal(page(json, "evacuation").steps.find(s => s.do === "Bring the pets").text, "Cat ×2");
  run(`S.profile.pets = []`);
  assert.ok(!steps(json, "evacuation").includes("Bring the pets"));
  run(`S.hazards.levels.tornado = "moderate"`);
  assert.equal(steps(json, "tornado")[0], "Go to your lowest inside room");
  run(`S.profile.home = "Mobile home"`);
  assert.equal(steps(json, "tornado")[0], "Leave for a sturdy building");
  run(`S.plan.meds = []; S.profile.members.forEach(m => { m.conditions = []; })`);
  assert.ok(!steps(json, "evacuation").includes("Take everyone's medications"), "no medications, no step");
});

test("the family plan fills in where lines and the foot, and a blank prints a line to write in", () => {
  const { json, run } = load({ fixture: FULL });
  const gas = page(json, "earthquake").steps.find(s => s.do === "Smell for gas leaks");
  assert.deepEqual(gas, { do: "Smell for gas leaks", label: "Gas shut-off", text: "Meter on the north wall, wrench on the hook beside it", note: "Smell gas? Get out, then shut it off outside. No flames or switches." });
  assert.equal(page(json, "housefire").steps.find(s => s.do === "Meet at your spot near home").text, "Mailbox at the end of the driveway");
  assert.deepEqual(json("goFoot(model().h)"), {
    meet: [{ label: "Near home", text: "Mailbox at the end of the driveway" }, { label: "Farther away", text: "Picnic shelter at Maple Street park" },
      { label: "If told to evacuate", text: "Aunt Jo's, 12 Cedar Lane, Eugene" }],
    call: [{ label: "Emergency", text: "911" }, { label: "Out-of-area contact", text: "Pat Lee (cousin) · 555-0142" }],
    meds: [{ label: "Sam", text: "Lisinopril 10 mg" }, { label: "Riley", text: "EpiPen Jr" }],
  });
  run(`S.plan = null`);
  const foot = json("goFoot(model().h)");
  assert.ok([...foot.meet, foot.call[1]].every(x => x.text === ""), "no plan: lines to write in");
  assert.deepEqual(foot.meds, [{ label: "Sam", text: "" }], "Sam takes daily medication, none named yet: a line for it");
  assert.equal(page(json, "earthquake").steps.find(s => s.do === "Smell for gas leaks").text, "");
});

test("a supply step points to the kits that hold it, in-date first, the expired marked", () => {
  const { json, run } = load({ fixture: FULL });
  const epi = () => page(json, "anaphylaxis").steps[0];
  assert.equal(epi().label, "Epinephrine");
  assert.equal(epi().text, "EpiPen Jr, Kids' go-bag (Kids' room) · Old EpiPen (expired), Trunk bag (Car trunk)");
  assert.equal(page(json, "hurricane"), undefined, "hurricanes aren't rated here");
  assert.equal(page(json, "earthquake").steps.find(s => s.do === "Check everyone for injuries").text, "First-aid kit, Hall closet go-bag (Hall closet) · First-aid pouch, Trunk bag (Car trunk)");
  run(`S.items = S.items.filter(i => i.category !== "allergy")`);
  assert.equal(epi().text, "", "none in a kit: a line to write where it is");
});

test("a step that needs one thing names only that thing, never another item from its category", () => {
  const { json, run } = load({ fixture: FULL });
  const step = (id, act) => page(json, id).steps.find(s => s.do === act);
  const add = (...its) => run(`S.items.push(...${JSON.stringify(its.map((it, n) => ({ id: "x" + n, qty: 1, ...it })))})`);
  // An antihistamine saved before the EpiPen in the same go-bag
  run(`S.items.unshift({ id: "benadryl", kitId: "go2", name: "Children's Benadryl", category: "allergy", qty: 1 })`);
  assert.equal(step("anaphylaxis", "Give the epinephrine").text, "EpiPen Jr, Kids' go-bag (Kids' room) · Old EpiPen (expired), Trunk bag (Car trunk)");
  // The EpiPen there expired, the antihistamine in date: the expired EpiPen is named, marked
  run(`S.items.find(i => i.name === "EpiPen Jr").expires = "2020-01"`);
  assert.equal(step("anaphylaxis", "Give the epinephrine").text, "EpiPen Jr (expired), Kids' go-bag (Kids' room) · Old EpiPen (expired), Trunk bag (Car trunk)");
  // Only an antihistamine anywhere: a line to write the EpiPen's place in
  run(`S.items = S.items.filter(i => !/epipen/i.test(i.name))`);
  assert.equal(step("anaphylaxis", "Give the epinephrine").text, "");
  // Glucose tablets and glucagon in one kit: each step names its own
  run(`S.profile.members[0].conditions = ["diabetes"]`);
  add({ kitId: "go", name: "Glucose tablets", category: "sugar" }, { kitId: "go", name: "Baqsimi glucagon", category: "sugar" },
    { kitId: "go", name: "Thermometer", category: "diagnostics" }, { kitId: "car", name: "CPR face shield", category: "cpr" });
  assert.equal(step("lowsugar", "Give 15 g of fast sugar").text, "Glucose tablets, Hall closet go-bag (Hall closet)");
  assert.equal(step("lowsugar", "Give glucagon if they can't swallow").text, "Baqsimi glucagon, Hall closet go-bag (Hall closet)");
  assert.equal(step("lowsugar", "Recheck in 15 minutes").text, "", "a thermometer isn't a glucose meter");
  // A face shield isn't an AED; a tourniquet is named only when there is one
  assert.equal(step("cardiac", "Send someone for the AED").text, "");
  assert.equal(step("injury", "Use the tourniquet on a limb").text, "Tourniquet, Hall closet go-bag (Hall closet)");
  assert.equal(core.GO_WANT.glucagon[1].test("Glucose tablets"), false);
  assert.equal(core.GO_WANT.fastsugar[1].test("Glucagon kit"), false);
  assert.equal(core.GO_WANT.glucosemeter[1].test("Pulse oximeter"), false);
});

test("an emergency with no steps written yet prints where its supplies are, and no steps", () => {
  const { json } = load({ fixture: FULL });
  const cuts = page(json, "cuts");
  assert.equal(cuts.written, false);
  assert.deepEqual(cuts.steps, []);
  assert.deepEqual(cuts.supplies.map(x => x.label), ["Wound care", "First aid"]);
});

test("the printed sheet: a page each, numbered steps with tick boxes, no buttons or plates, the household's text escaped", () => {
  const { json, run } = load({ fixture: FULL });
  run(`S.kits[0].name = "<b>Hall</b> bag"`);
  const html = run("viewGoSheet(model())"), n = sheet(json).length;
  assert.equal(html.match(/class="gs-page"/g).length, n);
  assert.equal(html.match(/<div class="gs-foot">/g).length, n, "the meeting place, contacts and medications at every page's foot");
  const ev = html.slice(html.indexOf('aria-label="Short-notice evacuation"')).split("</section>")[0];
  assert.equal(ev.match(/<li>/g).length, page(json, "evacuation").steps.length);
  assert.equal(ev.match(/class="gs-box"/g).length, page(json, "evacuation").steps.length);
  assert.match(ev, /<span class="gs-n">1<\/span><div><p class="gs-do">Grab the go-bags<\/p>/);
  assert.match(ev, /&lt;b&gt;Hall&lt;\/b&gt; bag \(Hall closet\)/);
  assert.doesNotMatch(html, /<button|plate|<b>Hall/);
  assert.match(html, /Follow local officials first/);
});

test("the print styles: Figtree 700 at 16pt for steps, 12pt for where lines, black on white, the app hidden", () => {
  const css = fs.readFileSync(PAGE, "utf8").match(/<style>([\s\S]*?)<\/style>/)[1];
  const rule = sel => css.match(new RegExp(`(^|\\n)${sel.replace(/[.#]/g, "\\$&")} \\{([^}]*)\\}`))?.[2] || "";
  assert.match(rule(".gs-n, .gs-do"), /font-size: 16pt; font-weight: 700/);
  assert.match(rule(".gs-where"), /font-size: 12pt/);
  assert.match(rule("#go-sheet"), /display: none;.*font-family: "Figtree".*color: #000; background: #fff/);
  const print = css.match(/@media print \{([\s\S]*?)\n\}/)[1];
  assert.match(print, /body\.go-print \.top, body\.go-print main, body\.go-print \.toast/);
  assert.match(print, /body\.go-print #go-sheet \{ display: block; \}/);
  assert.match(fs.readFileSync(PAGE, "utf8"), /family=Figtree:wght@300;400;500;600;700&/);
});

test("Print go sheet fills the sheet and prints it, and the next touch or key press empties it", async () => {
  const { run } = load({ fixture: FULL });
  run(`globalThis.box = { innerHTML: "" }; globalThis.seen = {}; globalThis.on = new Map();
    document.querySelector = s => s === "#go-sheet" ? box : null;
    document.body = { classList: { on: new Set(), add(c) { this.on.add(c); }, remove(c) { this.on.delete(c); } } };
    document.addEventListener = (t, fn, capture) => { if (capture) on.set(t, fn); };
    document.removeEventListener = (t, fn, capture) => { if (capture && on.get(t) === fn) on.delete(t); };
    window.print = () => { seen.printed = box.innerHTML; seen.printing = document.body.classList.on.has("go-print"); seen.waiting = [...on.keys()]; };`);
  await run("ACT.goPrint()");
  assert.match(run("seen.printed"), /class="gs-page"/);
  assert.equal(run("seen.printing"), true);
  // Not emptied when print() returns: a phone may still be drawing the pages
  assert.deepEqual(JSON.parse(run("JSON.stringify(seen.waiting)")), ["pointerdown", "keydown"]);
  assert.match(run("box.innerHTML"), /class="gs-page"/);
  run(`on.get("pointerdown")()`);
  assert.equal(run("box.innerHTML"), "");
  assert.equal(run(`document.body.classList.on.has("go-print")`), false);
  assert.equal(run("on.size"), 0, "both listeners removed");
  // A key press empties it too, and a second tap while the font loads prints once
  run(`seen.prints = 0; const p = window.print; window.print = () => { seen.prints++; p(); }`);
  await run("Promise.all([ACT.goPrint(), ACT.goPrint()])");
  assert.equal(run("seen.prints"), 1);
  run(`on.get("keydown")()`);
  assert.equal(run("box.innerHTML"), "");
});

test("the Household tab offers Print go sheet, beside the family plan", () => {
  const { run } = load({ fixture: "tests/household" });
  run("syncDraft()");
  const html = run("viewHousehold()");
  assert.match(html, /<button type="button" class="btn ghost sm" id="go-print" data-act="goPrint">.*Print go sheet<\/button>/);
  assert.ok(html.indexOf("go-print") > html.indexOf("Our plan"));
});
