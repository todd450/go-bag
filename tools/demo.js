#!/usr/bin/env node
// The public demo at /demo: the app itself, unchanged, opened on a made-up household (web/demo.json) that lives
// only in the visitor's tab. tools/fixture-db.js serves it from memory, as in previews, so the demo signs nobody
// in, reads and saves nothing, and never calls Claude. tools/build-web.js writes it into dist/.
//   node tools/demo.js > demo.html     prints it with core.js inline, to look at on its own
const fs = require("node:fs");
const path = require("node:path");
const { wrap, ROOT } = require("./page");

const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const js = s => s.replace(/</g, "\\u003c"); // keep "</script>" inside the data from closing the tag

// Runs in the browser, from its source, so it uses nothing from here. The demo's dates are written as distances
// from the visit, so something is always about to expire and nothing has gone years out of date.
function dated(f, now) {
  const month = n => { const d = new Date(now.getFullYear(), now.getMonth() + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
  const ago = n => now.getTime() - n * 864e5;
  const { assessedAgo, ...hazards } = f.hazards;
  return {
    ...f,
    hazards: { ...hazards, assessedAt: ago(assessedAgo) },
    kits: f.kits.map(({ checkedAgo, ...k }) => ({ ...k, checkedAt: ago(checkedAgo) })),
    items: f.items.map(({ expiresIn, ...i }) => (expiresIn === undefined ? i : { ...i, expires: month(expiresIn) })),
  };
}

// Also runs in the browser. The things that need Claude say so at the tap, and a photo dropped in says so at "Read",
// in the app's own toast. Go's call buttons don't dial from a made-up household. It listens on the way down, ahead of the page's own click handler.
function needsAccount() {
  const WHY = {
    pickPhotos: "Reading photos works in your own account. In the demo, add an item by hand.",
    readTray: "Reading photos works in your own account. In the demo, add an item by hand.",
    hzCheck: "Checking a town's hazards works in your own account.",
    rvRun: "Claude's review works in your own account.",
  };
  document.addEventListener("click", e => {
    const why = e.target.closest?.('a[href^="tel:"]') ? "The demo doesn't call anyone. In a real emergency, dial 911 on your phone."
      : WHY[e.target.closest?.("[data-act]")?.dataset.act];
    if (!why) return;
    e.preventDefault(); e.stopPropagation();
    window.toast(why);
  }, true);
}

// The strip above the app's header. It scrolls away, so the header and tabs stick where they always do. While the
// app makes its own header inert (Go, the shopping list), the strip's link can't take focus behind it either.
const BAR = `<style>
.demo-bar { background: var(--paper); border-bottom: 1px solid var(--rule); font-size: .85rem; }
.demo-bar > div { max-width: 1320px; margin: 0 auto; padding: 8px max(16px, env(safe-area-inset-right, 0px)) 8px max(16px, env(safe-area-inset-left, 0px)); display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.demo-bar p { margin: 0; }
.demo-bar a { flex: none; text-decoration: none; }
body:has(.top[inert]) .demo-bar { visibility: hidden; }
body .toast { z-index: 60; } /* over Go, where the call buttons answer */
@media print { .demo-bar { display: none; } .gs-fine::before { content: "Demo: a made-up family, not a real plan. "; font-weight: 700; } }
</style>
<aside class="demo-bar" aria-label="About this demo"><div><p><b>Demo:</b> a made-up family. Nothing is saved once you leave.</p><a class="btn sm" href="/app?start=new">Create an account</a></div></aside>
`;

function render({ head = "", core } = {}) {
  const extra = '<meta name="robots" content="noindex">' + head +
    `<script>window.GO_BAG_FIXTURE = (${dated})(${js(JSON.stringify(JSON.parse(read("web/demo.json"))))}, new Date());</script>` +
    `<script>${read("tools/fixture-db.js")}</script><script>(${needsAccount})();</script>`;
  const html = wrap(undefined, undefined, extra, core), open = "</head><body>";
  if (!html.includes(open)) throw new Error("demo: tools/page.js no longer writes </head><body>; update tools/demo.js");
  return html.replace(open, () => open + BAR);
}

if (require.main === module) process.stdout.write(render());
module.exports = { render, dated, needsAccount };
