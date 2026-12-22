# Design System: Go Bag

The source of truth for how Go Bag looks. Read it before any visual change. It was agreed with the
founder on 24 Nov 2026 as an evolution of the look that shipped then, not a replacement. The page
(`emergency-kit-audit.html`) and the landing page (`web/landing.html`) were restyled to it on
9 Dec 2026 (#194): its tokens, type, radius and flat cards are the current state. On 9 Dec 2026 the founder added two parts of a from-scratch proposal ("Ready and
Go"): status plates, and Go, the register for the hour an emergency happens. Of these, status
plates are built (#195), and so is Go, printed (#192) and on screen; only Go working with no
signal on screen waits on the founder.

## Product context

- **What this is:** photograph what is in your emergency kits and see how ready your household is,
  with a shopping list and a family plan that close the gaps.
- **Who it's for:** the person in a household who does the planning. A parent, not a prepper.
- **Space:** household preparedness. Its neighbours are institutional (Ready.gov, the Red Cross) or
  boutique kit shops (Preppi). None of them looks like a warm, well-made household tool.
- **Project type:** a phone-first web app that also works on a desktop, plus one landing page.
- **The one thing to remember:** calm competence. "This makes a scary subject feel handled."
  Every choice below serves that. When a choice does not, it loses.
- **Two speeds:** people open Go Bag calmly, a few times a season, to plan, and maybe once in the
  worst hour of their year. Everything here serves the first by default. **Go** (its own section
  below) is the register for the second.

## Aesthetic direction

- **Direction:** household fieldbook. Printed, warm and exact, like a well-kept binder. Not a
  dashboard, not a bunker catalogue.
- **Decoration:** minimal. The tab illustrations and the household's own kit photos are the only
  imagery. No stock photos, no storm pictures, no shields, no new ornamental illustration.
- **Mood:** opening a tidy drawer. Relief first, then a short list of what to do. Never fear.
- **Looked at, 24 Nov 2026:** ready.gov/kit (Merriweather and Source Sans, government green, square
  corners), redcross.org (Roboto and Open Sans, alarm red), preppi.com (cream block, heavy
  grotesque). Go Bag avoids all three: no gov serif-and-sans pairing, no alarm red, no luxury gloss.

## Typography

- **Body, labels, buttons, tables:** Figtree, 400 / 500 / 600 / 700. Friendly and clear at 15px.
  It replaces Inter everywhere except the wordmark.
- **Score numerals and display:** Fraunces, weight 600, `font-variation-settings: "SOFT" 60`,
  lining figures. It sets the readiness score in the ring, the header score, each kit's percentage,
  and at most one headline per screen. Nothing else: never labels, list rows, prices or buttons.
- **Data:** Figtree with `font-variant-numeric: tabular-nums` for prices, percentages in rows,
  weights and dates. Small numbers stay sans.
- **Wordmark:** frozen as it shipped on 24 Nov 2026: Inter 700, "Go" in cobalt, with the logo
  standing in for the space (the case until 22 Dec 2026). Changing `--f-display` must not redraw it; load Inter 700 for it alone, or
  convert the two words to outlines.
- **Loading:** Google Fonts, the same late-loading `<link>` the page uses today:
  `family=Figtree:wght@400;500;600;700&family=Fraunces:opsz,wght,SOFT@9..144,400..700,0..100&family=Inter:wght@700&display=swap`.
  Fallbacks: `system-ui, sans-serif` for Figtree and `Georgia, serif` for Fraunces.
- **Scale (base 15px, line height 1.5):**

  | Role | Size | Face and weight |
  |------|------|-----------------|
  | Score in the ring | 2.6rem | Fraunces 600 |
  | Kit readiness number | 2rem to 3.2rem | Fraunces 600 |
  | Wizard heading | 1.4rem | Figtree 600 |
  | Section heading (h2) | 1.2rem | Figtree 600 |
  | Card heading (h3) | 1.05rem | Figtree 600 |
  | Body | 15px | Figtree 400 |
  | Button, notice | 0.9rem | Figtree 600 |
  | Small, helper text | 0.85rem | Figtree 400 |
  | Eyebrow | 0.8rem | Figtree 500 |
  | Phone tab label | 0.72rem | Figtree 500 |

  Headings keep `letter-spacing: -.01em` to `-.015em` and `text-wrap: balance`.

## Color

- **Approach:** restrained. Ink on warm paper, with cobalt for the brand and persimmon for
  progress. Color is rare, so it means something when it appears.
- **Tokens** (the page's existing variable names):

  | Token | Light | Dark | Use |
  |-------|-------|------|-----|
  | `--paper` | `#F3F0E8` | `#15171A` | Page background. Barely warm, never beige. |
  | `--card` | `#FFFFFF` | `#1E2126` | Cards, header, tab bar. White, so photos keep their true color. |
  | `--ink` | `#1E2126` | `#F1EDE4` | Text, selected tab, focus ring. |
  | `--ink-2` | `#666A70` | `#A19F98` | Secondary text. |
  | `--rule` | `#E3DED3` | `#2E3238` | Hairlines, card borders, the ring's track. |
  | `--rule-2` | `#C4BEB1` | `#4A4F57` | Dashed and stronger borders. |
  | `--accent` / `--accent-ink` | `#1E2126` / `#FFFFFF` | `#F1EDE4` / `#15171A` | Primary pill buttons. |
  | `--brand` | `#2B59D9` | `#8AA8FF` | Wordmark, the kit gauge (case), "matters more to you" star, counts, the next-step plate's edge. |
  | `--brand-deep`, `--brand-tint`, `--brand-track` | `#1E43AE`, `#E8EEFC`, `#CCD8F6` | track `#28385F` | Brand states. Unchanged. |
  | `--meter` | `#DB5A26` | `#F07A45` | Partway progress only: the ring's arc and bars. |
  | `--good` | `#2F7D5B` | `#5BC489` | Ready, covered, points gained. |
  | `--warn` | `#8F6212` | `#E2AE4A` | Expiring soon. |
  | `--bad` | `#B23A2E` | `#F2695C` | Expired, destructive actions, errors. |
  | `--zone-0` to `--zone-7` | unchanged | unchanged | The bag's packing bands. |

- **Red only means expired, destructive or broken.** A gap, a missing essential or a 0% score is
  not an error: it is an unticked line. Show it in ink, with an empty outline where a mark would
  be (a status plate's outline: `--brand` for the next step, `--good` for Short). Never color a
  low score red.
- **Persimmon belongs to progress.** Not buttons, headings or decorative rules.
- **Contrast:** body and secondary text meet WCAG AA (4.5:1) on both `--paper` and `--card`.
  Check any new text color against both.
- **Dark mode:** the same roles on redesigned surfaces, as in the table. Follows
  `prefers-color-scheme` unless `data-theme` is set, as today.

### Logo

A go bag running out of an open exit door. It borrows the one sign everybody knows for "leave now", and
puts the bag in the runner's place. The founder chose it on 22 Dec 2026.

- **Colors are fixed**, like a sign's, and the same in light and dark: exit green `#00965A`, deep
  green `#0B2E23`, bag orange `#FF6B2C`, white. They belong to the logo alone and are not tokens:
  its green is not `--good`, and its orange is not `--meter`.
- **The cross is white on orange.** Never red on white, which is a protected emblem.
- **Two drawings:** `LOGO` in `emergency-kit-audit.html` for 48px and under (bigger bag, no
  doorknob), and `web/logo.svg` for anything bigger. `node tools/icons.js` writes the icon files.
- Always keep the green tile. Don't recolor it, mirror it (the bag leaves to the right, as on the
  sign), animate it, or fill it to a score.
- **The case is a gauge now, not the logo:** on each kit card its outline fills to that kit's score.

### Status plates

A status plate is a rounded square holding an icon from `ICONS`. Its form says whether the thing
counts: filled counts, a band along the bottom counts in part, and an outline does not count.
Color repeats it, in colors that already mean these things here, so no status depends on color
alone. Every edge and strike is 1.5px, except the next step's 2px.

| Status | Form | Color | Means |
|--------|------|-------|-------|
| Packed | filled | `--good` fill, `--card` icon | Covered, in date, counting. |
| Short | solid outline with a band across the bottom fifth, under the icon | `--good` edge, band and icon | Partly covered, as the page's "Short on" says. |
| Expiring soon | filled, top-right corner cut off at 45°, a third of the side | `--warn` fill, `--card` icon | Counts, but under 90 days left (`expState()` in `core.js`). |
| Expired | outline with a strike from bottom-left to top-right | `--bad` edge, strike and icon | Counts nothing (`core.js` skips it). |
| To get | dashed outline | `--ink-2` edge and icon | A gap: an unticked line, never an error. |
| Next step | solid outline, 2px | `--brand` edge and icon | The one gap that adds the most points. Still a blank; only its edge marks it. At most one per screen: where a "Next best step" panel is shown, it holds this plate, and the kit strips show that line as it otherwise would be. |

- **What gets a plate:** on Readiness, each kit row shows one plate per checklist line of the
  kit's standard (a category's quantity or a named essential), not one per item. A line is Packed
  when items with 90 days or more left cover it fully; Expiring when it is fully covered but one of those items has
  under 90 days left; Short when in-date items cover part of it; Expired when nothing in date
  covers it and an expired item is on it; otherwise To get. The next step marks one such line.
- **In the flat-lay:** an item's own picture, cut from the kit photo, stays: the household's
  photos are the product's imagery. Its status goes in a 20px badge in the tile's top-right
  corner, on a `--card` backing (a backing, not a status fill) so an outline never sits on the
  photo; the "×N" quantity moves to the top-left. Only an item with no picture shows a full 48px
  plate. An item takes its own status: packed, expiring or expired, or, when it is in date but
  counts nothing, a dashed `--ink-2` outline: "doesn't count yet" when no essential is picked or
  it is not on the kit's checklist, "doesn't count" when it is tagged as none of the
  essentials.
- **Order and overflow:** the strip shows what needs doing first: next step, expired, expiring,
  short, to get, then packed. When the row runs out of room, packed plates collapse first into one
  "n packed" count, then the rest into "+n more", so a packed plate never hides a gap. The kit's
  number and its bar stay: the strip says what, the bar says how much.
- **Size and shape:** 28px in a kit strip, 40px beside a next step, 48px for a flat-lay item with
  no picture and 20px as a badge on one, with a radius of a quarter of the side (7px, 10px, 12px,
  5px). The icon is 60% of the side, at the page's icon stroke (`stroke-width: 1.7` in the
  24-unit viewBox), or 2.4 on a 20px badge so it doesn't fade to a hairline.
- **Name:** every plate is `role="img"` with an accessible name of its line or item and status,
  such as `aria-label="Water: expired"`; the icon inside stays `aria-hidden`. In the flat-lay, the
  status goes in the tile button's own label ("Water, expired, edit"), which would otherwise
  override the badge's.
- **Contrast:** every fill, edge and icon is about 5:1 or more against `--card` in both themes
  (the lowest is `--good` in light, 4.99:1), and at least 4.38:1 against `--paper`, where flat-lay
  tiles sit (`--good` again). Icons need 3:1. The dashed edge is `--ink-2`, not `--rule-2`:
  `--rule-2` is under 2:1 against `--card` and would vanish.
- **Print:** black on white, the forms carry it all: packed solid, short outlined with a band,
  expiring solid with the cut corner, expired outlined and struck, to get dashed, and the next step
  a 2px outline.
- **Plates show status, not progress.** Persimmon stays on the ring and bars, and plates never
  take it. Outside plates, these colors keep the uses in the token table.

## Spacing

- **Base unit:** 4px. **Density:** comfortable.
- **Scale:** 2, 4, 8, 12, 16, 24, 32, 48, 64.
- **In use:** 16px phone gutters, 24px between panels and sections, 20px by 24px panel padding
  (16px on phones), 10px inside a stack, 8px between related facts.
- **Touch targets:** 40px minimum height for buttons, 32px for chips; 64px in Go.

## Layout

- **Approach:** grid-disciplined, and unchanged from 24 Nov 2026.
- **Structure:** a sticky header (wordmark left, illustrated tabs centred, score right) over one
  working column. On phones the tabs become a bottom bar. Kits read as photo cards.
- **Max content width:** 1320px. Text blocks stop at 70ch.
- **Breakpoints:** 560, 640, 760 and 1000px, as the page has them.
- **Radius:** 4px for small tags, 12px for notices and menus, 14px for cards on phones and tiles,
  16px for panels, a quarter of the side for status plates, and a full pill for buttons, chips
  and the header score. Not one radius for everything.
- **Elevation:** none. Cards sit on the paper with a 1px `--rule` hairline and no shadow. The
  page reads as printed, not floating.

## Motion

- **Approach:** minimal and functional. Motion explains a change; it never decorates.
- **Durations:** 100 to 150ms for presses and hovers, 250ms for the tab art, 700ms for the ring
  filling.
- **Easing:** `cubic-bezier(.2, .8, .2, 1)` for progress. The tab art's small bounce on hover
  (`cubic-bezier(.3, 1.6, .5, 1)`) is the one playful moment; do not add a second.
- **Reduced motion:** every animation has a `prefers-reduced-motion: reduce` rule that removes it.

## Go: the hour it happens

Go is the register for using Go Bag during an emergency: the go sheet for each emergency (rung 8
in `docs/eleven-stars.md`), on screen or printed. Both are built: the printed sheet (#192) and Go on
screen, opened by a Go button in the header on every tab (an everyday button: Go's black and glow stay
inside Go). Working with no signal on screen waits on the founder. Go uses these values in place of the everyday ones above. Every other rule in this file still holds, except
that Go leaves out the header, tabs and score.

| Token | Everyday | Go | Because |
|-------|----------|----|---------|
| Ground | `--paper` and `--card` | `--go-ground` `#000000` | The power may be out for days, and black uses less battery on OLED screens. |
| Text | `--ink`, `--ink-2` | `--go-ink` `#F2F6F3`, `--go-ink-2` `#A3B0AA` | Every text at least 7:1 (WCAG AAA): 19:1 and 9:1 on black, for smoke, glare and cracked screens. |
| Accent | cobalt, persimmon | `--go-glow` `#BDF3A4`: the current step's segment and its button, nothing else | Like glow-in-the-dark exit markings. Black text on it is 16:1. |
| Lines | `--rule` | `--go-rule` `#2A302D` | Steps not reached yet, and dividers. Never the only cue. |
| Instruction | 1.4rem Figtree 600 | 2.4rem Figtree 700, line height 1.1 | Read at arm's length, in a hurry. |
| Body | 15px Figtree 400 | 1.3rem Figtree 500; nothing under 1.05rem | The same reason, one step down from the instruction. |
| Button | 40px pill, 0.9rem | 64px pill, full width, 1.4rem Figtree 700. Only the step's main button is filled with `--go-glow` (black text); "Can't find it" and call buttons have a 2px `--go-ink-2` edge and `--go-ink` text | Shaking hands, gloves, a child on one hip. |
| Actions | as many as needed | on a step screen, one, plus "Can't find it" (the emergency list and the last step's call buttons are the exceptions) | Every choice costs time when people are frightened. |
| Motion | as in Motion | none: steps cut | Animation spends time and battery. |
| Network | syncs | printed or saved as a PDF beforehand, it works with no signal | Phone networks jam or fail in disasters. Working on screen with no signal waits on the founder's call (how the app stores data). |

- **Getting there:** once built, Go is one tap from every tab. That tap opens the household's
  emergencies as 64px rows, leaving out the ones that don't apply, highest weight first (the
  score's own weights); choosing one starts its steps.
- **The screen:** at the top, "Close" in `--go-ink-2` (a 64px target, not counted as an action),
  the emergency's name in Figtree 700 at 1.4rem in `--go-ink` (no Fraunces in Go), and "Step 2
  of 6" in `--go-ink-2`. Then a row of step segments: done in `--go-ink-2`, current in
  `--go-glow`, not yet in `--go-rule`. Then what is done in `--go-ink-2`, the one instruction, one
  line on where to find it, and the next step in `--go-ink-2`. The buttons sit at the bottom
  within thumb reach, with the meeting place below.
- **Can't find it:** skips to the next step and lists the skipped step again at the end.
- **Last step:** every sheet ends with who to call and the household's medications. Tap-to-call
  buttons are allowed there, one 64px pill each.
- **Theme:** Go is black in light and dark mode alike; it ignores `prefers-color-scheme` and
  `data-theme`. The glow never appears on an everyday screen.
- **Print:** one page per emergency, black on white: every step as a numbered checklist with tick
  boxes, instructions in Figtree 700 at 16pt, where-to-find lines at 12pt, no buttons and no
  plates, and the meeting place, contacts and medications at the foot. Printing needs no
  decision. Built on 9 Dec 2026 (#192): "Print go sheet" on the Household tab, beside the family
  plan. Its steps are `GO_STEPS` in `core.js`, the same for every household, and each step's
  where-to-find line comes from the household's own kits, plan and medications. A blank in the plan
  prints as a line to write in by hand.
- **Words:** one order per screen, verb first, six words or fewer (not counting a kit's or a
  person's name), and no question it does not need answered. Everyday screens explain why, in
  whole sentences.

  | Moment | Everyday | Go |
  |--------|----------|----|
  | A kit | The hall closet go-bag covers 1 of the 25 things a 72-hour bag needs for your household. | Grab the hall closet go-bag. |
  | A gap | The trunk bag has no radio yet. One would bring alerts when phones are down. | Use the car's radio. |
  | A step done | Packed. The go-bag now has water for 3 days. | Grab the medicine bag next. |

## Do not

- Use red, hazard yellow, tactical olive or stencil type to make a point.
- Set Fraunces on anything but score numerals and one headline per screen.
- Tint the cards: photos sit on them.
- Add shadows, gradients, decorative blobs or icon grids. A kit's status plates are the one
  exception: they are data, not decoration.
- Fill a plate that does not count, or show a gap as anything but an outline.
- Bring Go's black, glow or sizes onto an everyday screen, or the everyday accents into Go.
- Animate anything in Go, or put more than one action and its way out on a Go step screen (the
  emergency list and the last step's call buttons excepted).
- Add shame or celebration to the score: no streaks, no confetti. Pair every score with the next
  useful step instead.

## Decisions log

| Date | Decision | Rationale |
|------|----------|-----------|
| 24 Nov 2026 | Design system written by `/design-consultation`. The founder chose to evolve the shipped look, not replace it. | Layout, wordmark, tab art and ring were already approved; the typeface and grey-on-white palette were what made it look like any other app. |
| 24 Nov 2026 | Memorable thing: calm competence. | The product's job is to turn a frightening subject into a short list. |
| 24 Nov 2026 | Figtree for text, Fraunces for score numerals. | A serif score in a sans app is the one thing people remember. Codex's Source Sans 3 and Newsreader was close to Ready.gov's own pairing. |
| 24 Nov 2026 | Warm paper `#F3F0E8`, white cards, no shadows. | Three independent proposals (this session, Codex, a second Claude) agreed on warm paper and ink. Cards stay white so kit photos are not tinted. |
| 24 Nov 2026 | Red means expired, destructive or broken, never a gap or a low score. | The category shouts; Go Bag writes things down. |
| 24 Nov 2026 | Wordmark frozen in Inter 700. | It was the founder's pick (PR #91) and a font change must not redraw it. |
| 24 Nov 2026 | Approved from a before/after of the real app, all tabs, phone and desktop. | Not shown in that preview, so still unseen by the founder: a Fraunces headline, and dark mode. |
| 9 Dec 2026 | Status plates added, from the "Ready and Go" proposal. | A kit should read at a glance. A plate's form says whether it counts (filled, band, outline), so no status rests on color alone; its colors are ones that already mean packed, expiring and expired here, and a gap, the next step included, stays an outline. |
| 9 Dec 2026 | Go added: a black, one-step register for the emergency itself, written down before it is built. | The product exists for the first hour of a real emergency (rung 8 in `docs/eleven-stars.md`), and the everyday look is made for planning. Writing it down now keeps the go sheet, printed or on screen, consistent when it is built. |
| 9 Dec 2026 | Go uses Figtree at larger sizes, not a new typeface. | The proposal set everything in Atkinson Hyperlegible. One family keeps loading light, and size and contrast do the work. |
| 9 Dec 2026 | The founder chose to blend these two parts into the fieldbook, not replace it. | Not adopted from the proposal: a white ground, Atkinson Hyperlegible throughout, the four safety-sign colors (RAL 6032, 5005, 1003, 3001) and its own pictograms. The proposal, private to the founder: https://claude.ai/artifact/TxaFAEnGu8X5brtKxJ9GTc |
| 9 Dec 2026 | Plates and Go exist only as mock-ups. | Not yet seen by the founder in the real app. Approve each from a before/after of the real app, as on 24 Nov. |
| 10 Dec 2026 | Status plates built (#195), approved from a before/after of the real app. | Two choices the spec left open: a kit row keeps its "Missing…" sentence under the strip, since an icon alone doesn't say which essential is missing; and a flat-lay item with no picture puts its "×N" under its 48px plate, so a big number never covers it. |
| 9 Dec 2026 | The go sheet's steps are a fixed list for each emergency, written from public US guidance and kept in `core.js` (#192, option B). | The app stored no steps. A fixed list adds no saved data, every household gets the same reviewed wording, and it changes only through a pull request. Claude writing each household's steps, or the household writing its own, were not chosen. |
| 22 Dec 2026 | The logo is a go bag running out of an exit door. The case stays only as each kit card's gauge. | The founder did not love the case. The new one says bag and emergency at a glance. The header and tab no longer fill to the score: the header prints it, in figures, beside the tabs. The palette is unchanged. |
