// The header the founder picked on #154 (option A, 14 Nov 2026), in the look they picked on 22 Dec 2026:
// - Desktop: one row. The wordmark is left, the tabs are centred with a line icon beside each label and a
//   2px underline under the selected one, and the score and the account button (web/runtime.js's, on Vercel) are right.
// - Phone: the tabs are the bottom bar, with the same icons; the selected one is in ink and heavier.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { load } = require("./load");
const { chrome } = require("./phone");
const { openChrome } = require("../tools/screenshots");
const { wrap } = require("../tools/page");

const skip = !chrome && "no Chrome found (set CHROME)";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const markup = fs.readFileSync(path.join(__dirname, "..", "emergency-kit-audit.html"), "utf8");

test("each tab's icon is a line icon in its label's colour, hidden from screen readers", () => {
  for (const [tab, svg] of Object.entries(load().json("TAB_ICON"))) {
    assert.match(svg, /^<svg class="art" viewBox="0 0 24 24" aria-hidden="true"><path d="[^"]+"\/><\/svg>$/, tab);
  }
  assert.match(markup, /nav\.tabs \.art \{[^}]*stroke: currentColor/);
});

// Opens the standard household at one width on one tab, with a stand-in for the runtime's 40px account button
async function onPage(width, hash, steps) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "go-bag-header-"));
  const file = path.join(dir, "index.html");
  fs.writeFileSync(file, wrap(undefined, "tests/household"));
  const page = await openChrome(chrome);
  const ev = async e => {
    const r = await page.send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(`${e}: ${r.exceptionDetails.exception?.description}`);
    return r.result.value;
  };
  try {
    await page.send("Emulation.setDeviceMetricsOverride", { width, height: 844, deviceScaleFactor: 1, mobile: width < 600 });
    const loaded = page.once("Page.loadEventFired");
    await page.send("Page.navigate", { url: `file://${file}#${hash}` });
    await loaded;
    for (let i = 0; i < 50 && !await ev("S.loaded"); i++) await sleep(50);
    assert.ok(await ev("S.loaded"), `never loaded at ${width}px`);
    await ev(`(d => { d.className = "gb-acct"; d.style.cssText = innerWidth > 640 ? "width:40px;height:40px;flex:none" : "width:34px;height:34px;flex:none"; document.querySelector(".hdr-end").append(d); return 1; })(document.createElement("div"))`);
    return await steps(ev);
  } finally {
    await page.close();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}

const box = sel => `(r => r && { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height, width: r.width })(document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect())`;
const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

for (const width of [1440, 1024, 800, 760, 641]) {
  test(`at ${width}px the header is one row: wordmark, tabs with their icons, then the score and the account, none overlapping`, { skip }, async () => {
    await onPage(width, "kits", async ev => {
      const [top, brand, nav, end, score, acct] = await Promise.all([".top", ".brand", "#tabs", ".hdr-end", "#hdr-score", ".gb-acct"].map(s => ev(box(s))));
      assert.ok(top.height <= 82, `one row, ${top.height}px tall`);
      for (const [name, b] of Object.entries({ brand, nav, end })) assert.ok(b.top >= top.top && b.bottom <= top.bottom + 1, `${name} is inside the header's row`);
      assert.ok(brand.right <= nav.left && nav.right <= end.left, "wordmark, tabs, then the end group, left to right");
      assert.ok(!overlap(brand, nav) && !overlap(nav, end), "nothing overlaps");
      assert.ok(score.width > 0 && score.right <= acct.left, "the score, then the account button");
      assert.ok(Math.abs(acct.right - (top.right - Math.max(16, (top.width - 1320) / 2 + 16))) < 1, "the account button ends at the page's right gutter");
      assert.ok(await ev("document.scrollingElement.scrollWidth <= innerWidth"), "nothing scrolls sideways");
      const tabs = await ev(`[...document.querySelectorAll("#tabs button")].map(b => { const s = getComputedStyle(b), i = b.querySelector(".art").getBoundingClientRect();
        return { v: b.dataset.v, current: b.getAttribute("aria-current"), line: s.borderBottomWidth, lineColor: s.borderBottomColor, icon: i.width, color: s.color }; })`);
      const ink = await ev(`getComputedStyle(document.body).color`);
      for (const t of tabs) {
        assert.equal(t.icon, width > 760 ? 24 : 0, `${t.v}: its icon is ${t.icon}px`); // no room for icons on one row under 761px
        if (t.current === "page") assert.deepEqual([t.line, t.lineColor, t.color], ["2px", ink, ink], `${t.v}, selected: dark, with a 2px dark underline`);
        else assert.notEqual(t.color, ink, `${t.v}: grey when not selected`);
      }
    });
  });
}

test("at 390px the tabs are a bottom bar with the same icons, the selected one in ink and heavier", { skip }, async () => {
  await onPage(390, "kits", async ev => {
    const [top, nav, brand, acct] = await Promise.all([".top", "#tabs", ".brand", ".gb-acct"].map(s => ev(box(s))));
    assert.ok(top.height <= 60, `a slim top bar, ${top.height}px tall`);
    assert.ok(Math.abs(nav.bottom - 844) < 1, "the tabs sit at the bottom of the screen");
    assert.ok(brand.right < acct.left && acct.top >= top.top && acct.bottom <= top.bottom, "the account button is in the top bar, right of the wordmark");
    const tabs = await ev(`[...document.querySelectorAll("#tabs button")].map(b => { const s = getComputedStyle(b); return { v: b.dataset.v, on: b.getAttribute("aria-current") === "page", ink: s.color, weight: +s.fontWeight, icon: b.querySelector(".art").getBoundingClientRect().width }; })`);
    const ink = await ev(`getComputedStyle(document.body).color`), on = tabs.filter(t => t.on);
    assert.deepEqual(on.map(t => [t.v, t.ink]), [["kits", ink]], "the selected tab is in the page's ink");
    for (const t of tabs) { assert.equal(t.icon, 24); if (!t.on) assert.ok(t.ink !== ink && t.weight < on[0].weight, `${t.v} is greyer and lighter`); }
    assert.ok(await ev("document.scrollingElement.scrollWidth <= innerWidth"), "nothing scrolls sideways");
  });
});

// The runtime's own account code (web/runtime.js), run in the page with a made-up email, as Vercel runs it once signed in
const RT = fs.readFileSync(path.join(__dirname, "..", "web", "runtime.js"), "utf8");
const ACCOUNT = RT.slice(RT.indexOf("  /* ---------- the account button"), RT.indexOf("  // Resolves once someone is signed in"));

test("the real account button fits the header at every width, and its panel stays on screen", { skip }, async () => {
  for (const width of [1440, 760, 641, 390]) {
    await onPage(width, "kits", async ev => {
      await ev(`document.querySelector(".gb-acct").remove(), (() => { ${ACCOUNT}; addAccount({ user: { email: "a.very.long.name.for.testing@example.com" } }); })(), 1`);
      const [top, end, acct] = await Promise.all([".top", ".hdr-end", ".gb-acct"].map(s => ev(box(s))));
      assert.ok(acct.top >= top.top && acct.bottom <= top.bottom && acct.right <= end.right + 0.5, `${width}px: in the header's row, at its end`);
      await ev(`document.querySelector(".gb-acct").open = true, 1`);
      const menu = await ev(box(".gb-menu"));
      assert.ok(menu.left >= 0 && menu.right <= width, `${width}px: the panel is on screen (${menu.left}–${menu.right})`);
      assert.ok(await ev("document.scrollingElement.scrollWidth <= innerWidth"), `${width}px: nothing scrolls sideways`);
    });
  }
});

test("Escape closes the account panel and nothing else; tabbing past Log out closes it too", { skip }, async () => {
  await onPage(1440, "kits", async ev => {
    await ev(`document.querySelector(".gb-acct").remove(), (() => { ${ACCOUNT}; addAccount({ user: { email: "sam@example.com" } }); })(), 1`);
    const esc = `document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })), 1`;
    const open = `document.querySelector(".gb-acct").open`;
    // From the keyboard: Escape closes the panel and puts focus back on the button
    await ev(`${open} = true, document.querySelector(".gb-out").focus(), 1`);
    await ev(esc);
    assert.equal(await ev(open), false, "the panel closed");
    assert.equal(await ev(`document.activeElement === document.querySelector(".gb-acct > summary")`), true, "focus is back on the button");
    // Tab past Log out: the panel closes once focus is outside it
    await ev(`${open} = true, document.querySelector(".gb-out").focus(), document.querySelector("#tabs button").focus(), 1`);
    assert.equal(await ev(open), false, "focus left the panel, so it closed");
    // Opened with the mouse over Review all: one Escape closes the panel, and Review stays open
    await ev(`S.allKits = true, render(), ${open} = true, 1`);
    await ev(esc);
    assert.equal(await ev(open), false, "the panel closed");
    assert.equal(await ev(`S.allKits`), true, "Review is still open: one Escape, one thing closed");
    await ev(esc);
    assert.notEqual(await ev(`S.allKits`), true, "the next Escape is the page's again");
  });
});
