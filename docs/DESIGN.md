# GalliPark design system

One idea: **the blue Indian "P" parking sign on a warm off-white page.** Blue is the brand and the colour of every primary action. The status colours behave like road paint and signal lights, and mean the same thing everywhere. Light only. The audience includes elderly first-time smartphone users on cheap Android phones in direct sunlight, so everything is big, high-contrast and one tap.

Source of truth: `src/app/globals.css` (tokens, helper classes, keyframes). Shared pieces live in `src/components/ui/` and `src/components/brand/`.

## Colour

Use them as Tailwind classes: `bg-*`, `text-*`, `border-*`.

| Token | Hex | Use |
|---|---|---|
| `accent` | #1f4fd1 | Brand blue: primary buttons, the home band, selected states, links |
| `accent-hover` / `accent-deep` | #1a43b3 / #17399a | Hover / pressed, and text on `accent-soft` |
| `accent-soft` / `accent-line` | #eef3ff / #c8d6fa | Selected row, parked banner; its hairline |
| `free` / `filling` / `full` | #15803d / #b45309 / #b91c1c | Status **text** (numbers, words). AA on white |
| `free-paint` / `filling-paint` / `full-paint` | #16a34a / #d97706 / #dc2626 | Status **marks**: dots, thin bars, map lines, chart series (≥3:1) |
| `*-soft` | | Quiet status fills (e.g. "You parked here") |
| `ink` | #18181b | Main text |
| `muted` | #57534e | Secondary text (7:1) |
| `faint` | #78716c | Tertiary text, still AA. Never lighter than this for text |
| `line` / `line-strong` | #e7e5e4 / #d6d3d1 | Hairlines / input and secondary-button borders |
| `wash` | #f4f3ef | Hover fill, skeletons, quiet tracks |
| `canvas` | #fafaf7 | Page background (body) |
| `surface` | #ffffff | Panels, sheet, inputs |

In JS (maps, charts, SVG), use `STATUS_COLOR` from `src/components/ui/statusColors.ts`; these are the paint hexes. That module is plain, so it is safe in server components. `STATUS_TEXT_CLASS` gives the text classes.

## Type

- **Geist** for Latin and **Noto Sans Devanagari** for Hindi/Marathi, both inside `font-sans`. Devanagari must look as good as English.
- Scale: display 42 → 68px (`.gp-display`), h1 32–34, h2 24, title 20, **body 17** (driver pages), small 15 (the floor for secondary text), caption 13 (labels only).
- Headings: `font-semibold tracking-tight`.
- `.gp-display`: tight tracking, 1.04 leading, balanced wrap. For hero headlines.
- `.gp-num`: tabular, tight figures for free-spot counts. Sizes: 34px in rows, 40px on area headers, 52–64px in the hero and lane detail.
- `.gp-kicker`: 13px/600/0.08em uppercase label. It is not uppercased in hi/mr.
- **Devanagari safety net** in `globals.css`: under `:lang(hi|mr)`, `tracking-tight` and `.gp-display` lose their negative tracking (it breaks the shirorekha), and `leading-none/tight/snug` relax to 1.32 so matras don't clip. Don't fight it.

## Space, radius, elevation

- 4px grid. Separate sections with whitespace (`mt-12`–`mt-16`) and hairlines, not boxes.
- Lists are **divided rows** (`divide-y divide-line border-y border-line`), never grids of bordered cards.
- Radius: buttons/inputs `rounded-xl`, panels/map frames `rounded-2xl`, search panel and bottom sheet `rounded-3xl` / `rounded-t-3xl`.
- Tap targets ≥ 44px. Primary actions are `lg` (56px) or `xl` (64px).
- Shadows are for **floating things only**: `shadow-float` for the search panel, popovers and map overlays; `shadow-sheet` for the bottom sheet. Ordinary content never gets a shadow.

## Motion (CSS only; reduced motion handled globally)

- `animate-sheet-up` (sheet), `animate-rise` (hero entering), `animate-fade-in`.
- `.gp-press`: scale .98 on `:active`. Every `buttonClass` has it.
- `<span className="gp-live-dot text-free-paint" />`: one calm pulse ring; it takes `currentColor`.
- `AnimatedNumber`: counts to new values when live data refreshes (600 ms ease-out).
- `.gp-road-dash`: the moving route dashes in the brand illustration.

## Components

`src/components/ui/`
- `Button`, `ButtonLink`, `buttonClass(variant, size, extra)`. Variants are `primary | secondary | ghost | danger | inverse`; `inverse` is the white button for the blue band. Sizes are `sm | md | lg | xl`.
- `StatusMark({status, size})`: dot + word. No pill badges, ever.
- `ConfidenceLine({availability})`: a live dot for "Live", a ring for "Recent", a dashed ring for "Predicted".
- `OccupancyBar({occupancy, status})`: a thin 4px road-paint bar. The painted part is the share still **free**, like a fuel gauge.
- `AnimatedNumber({value})` and `LiveLabel({children, tone})` (live dot + kicker).
- `Logo({href, tone})`, `LogoMark({size, tone: "brand"|"inverse"})`. The app icons copy the mark in `src/lib/platform/logoSvg.ts`; keep them in sync.
- `SiteHeader({children, logoHref, tone: "default"|"brand"})` and `LanguageSwitcher({className, tone})`.

`src/components/brand/` (inline SVG, flat, geometric):
- `GalliScene({tone: "onBrand"|"onLight"})`: a main road with a kerb-side jam, side lanes with free (dashed) and taken slots, a signal dot per lane, the P sign, and a green route into the free lane. This is the hero art and the source of the illustration language.
- `StepArt({step: 1|2|3})`: "How it works" drawings.
- `EmptyLanes`: empty and error states.
- `PSign({size})`: the sign itself.
- `LaneGlyph({zones, size})`: a tiny schematic of real lane geometry in live status colours.

Illustration rules: roads are thick flat shapes, with a dashed white centre line on the main road. Gallis branch at right angles. Cars are small rounded rectangles; free slots are dashed outlines in free colour. Strokes are 1.5–2.5px. No gradients, shading, people or emoji.

## Map (`src/components/map/ZoneMap.tsx`)

- OpenFreeMap Positron, warmed on load (background #f5f4f0, buildings and water tinted).
- Lanes are drawn as road paint: a white casing under the status-paint line, with round caps and joins.
- The selected lane is thicker and sits on a flat 20%-opacity halo of its own colour; the other lanes fade to 45%.
- Free-spot counts appear on the lanes from zoom 15.6 (Noto Sans Bold, white text with a status-colour halo).
- The entry marker is the blue P sign on a post. "You are here" is a blue dot with a white ring.
- The props API is shared with the NMC dashboard. Don't change it.

## Page patterns

- **Home**: a solid blue band containing the header, a live kicker, the display headline, the tagline, the live free-spot total and `GalliScene`. A white search panel floats over the band's lower edge with the input, mic, Find, vehicle toggle and Near me. Below it come saved lanes, the area list (glyph, name, lanes-free line, bar, big number), "How it works" with `StepArt`, a credibility line and the footer.
- **Easy mode**: the band holds one question and a large white mic roundel; below are Near me, the vehicle toggle and big area rows. No extras.
- **Area**: map on top on phones and on the right on desktop; a live header with a big free count; vehicle and arrival pickers; lane rows with a status rail on the left.
- **Lane detail**: a bottom sheet on phones; on desktop it docks over the list, so the selected lane stays visible on the map. Order: the big number with its bar, status + confidence + Listen, Navigate (primary), I parked here, forecast, one-tap report, facts, then a quiet Flag link.
- **QR landing**: the P sign, the lane name and three solid road-sign buttons (Free green / Filling amber / Full red, white text) for direct sun.

### NMC and reach pages

- **Numbered sections**: a small accent number such as "01" in `.gp-num` above the h2. On /about, the number and heading sit in a 260px left rail with the content on the right.
- **Heavy top rule** for key data blocks: `border-t-2 border-ink` over hairline-divided rows. Used for the NMC numbers row, recommendations, metrics and table headers.
- **Before/after charts**:
  - the before-pilot series is stone #a8a29e;
  - the pilot series is accent, on an accent-soft band;
  - a dashed "Pilot launch →" label marks the start;
  - the headline change sits at the top right of each chart.
  - The colours live in `components/nmc/format.ts` (`CHART`).
- **Outcome sentence**: one `.gp-display` line with its numbers coloured, `free` for the good change and `accent` for the new value. Used on /nmc and /about.
- **Simulated-data marker**: a small dashed-ring dot next to the "simulated" note, the counterpart to the live dot.

## Do / don't

Do:
- Use whitespace and hairlines, one blue primary action per screen, and big numbers.
- Write status as a dot + word; keep the colours consistent everywhere.
- Check every screen in EN, हिंदी and मराठी at 375px.

Don't:
- Use a dark theme or dark sections. The solid blue home band is the only coloured block.
- Use glows, blobs, glassmorphism, gradients or pill badges.
- Put icons inside tinted circles or squares.
- Use grids of identical bordered cards.
- Use emoji as decoration, stock photos or zinc-* utilities (use the tokens).
