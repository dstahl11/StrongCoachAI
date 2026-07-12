---
name: StrongCoach
description: A self-hosted strength-training app with an AI coach that knows you.
colors:
  coach-blue: "#1d54d6"
  coach-blue-bright: "#2f6df6"
  coach-blue-press: "#1846b8"
  coach-blue-tint: "#eff5ff"
  canvas: "#f3f4f6"
  card: "#ffffff"
  ink: "#111827"
  muted: "#6b7280"
  line: "#e5e7eb"
  good: "#15803d"
  bad: "#b91c1c"
  warn: "#b45309"
  warn-bg: "#fef3c7"
  on-accent: "#ffffff"
  chart-1: "#06b6d4"
  chart-2: "#3b82f6"
  chart-3: "#ec4899"
  chart-4: "#8b5cf6"
  chart-5: "#f59e0b"
  chart-6: "#10b981"
  chart-7: "#ef4444"
typography:
  headline:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
  title:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.45
  body:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  md: "0.5rem"
  lg: "0.75rem"
  xl: "1rem"
  full: "9999px"
spacing:
  sm: "0.5rem"
  md: "1rem"
  lg: "1.25rem"
  xl: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.coach-blue}"
    textColor: "{colors.card}"
    rounded: "{rounded.lg}"
    padding: "0.75rem 1rem"
  button-primary-hover:
    backgroundColor: "{colors.coach-blue-press}"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.xl}"
    padding: "1.25rem"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0.5rem 0.75rem"
  chip-active:
    backgroundColor: "{colors.coach-blue-tint}"
    textColor: "{colors.coach-blue}"
    rounded: "{rounded.full}"
    padding: "0.125rem 0.5rem"
---

# Design System: StrongCoach

## 1. Overview

**Creative North Star: "The Coach's Clipboard"**

StrongCoach looks like a clean training log with a coach's handwriting in the margins: structured, legible data — sets, weights, trends — warmed up by human annotations wherever the coach speaks. The chrome is quiet and familiar (product register: earned familiarity, the tool disappears into the workout); the personality arrives through Hank's voice, PR moments, and encouraging copy, never through decoration. Controls are friendly and tappable — generous radii, big hit areas — because the primary context is a phone at the rack with sweaty hands.

This system explicitly rejects aggro gym branding (black/red, shouty type), gamified fitness mechanics (confetti, badges, streak guilt), corporate SaaS dashboard blandness (KPI-tile grids, gradient heroes), and clinical health-portal sterility. It is a household tool: a non-lifter can navigate it without a manual.

**Key Characteristics:**
- Semantic color tokens (`canvas/card/ink/muted/line/brand/good/bad/warn`) with a full dark-mode remap — components never change between themes.
- One system sans at a tight product scale; hierarchy comes from weight, not size.
- Flat-by-default: 1px borders define structure, shadows mean "floating."
- Friendly, tappable shapes: rounded-2xl cards, rounded-lg/xl controls, 44px-class touch targets.
- Restrained color strategy: Coach Blue on ≤10% of any screen, always meaning action or state.

## 2. Colors

A restrained cool-neutral field where one blue does all the talking.

### Primary
- **Coach Blue** (#1d54d6, brand-600): the coach's voice in the UI — primary action buttons, active nav, links. Hover deepens to **Coach Blue Press** (#1846b8, brand-700).
- **Coach Blue Bright** (#2f6df6, brand-500): focus rings, chart strokes, input focus borders — the attention-getting register of the same voice.
- **Coach Blue Tint** (#eff5ff / #dbe7fe, brand-50/100): selected-state washes and pills (active nav tile, "Admin" badge, coach-programmed markers).

### Neutral
- **Canvas** (#f3f4f6): the page background — a cool light gray that lets white cards read as paper on the clipboard.
- **Card** (#ffffff): every content surface.
- **Ink** (#111827): all primary text.
- **Muted** (#6b7280): secondary text, placeholder labels, inactive icons. On small text, verify 4.5:1 against its actual background.
- **Line** (#e5e7eb): 1px borders and dividers — the structural skeleton of the flat system.

### Semantic
- **Good** (#15803d): completed workouts, PR celebrations, success confirmations. Deep enough to carry small text on white (5.2:1) and white icons on its fill.
- **Bad** (#b91c1c): destructive actions, errors, missed-state markers. Same rule: legible as small text on canvas and as a fill under white text.
- **Warn** (#b45309 on #fef3c7): travel blackouts, temp-password badges — always the text/bg pair, never amber alone.
- **On-Accent** (#ffffff light / #0d1117 dark): the only text/icon color allowed on top of brand/ink/good/bad fills. Dark mode lightens those fills, so white text on them fails contrast — this token flips to near-black automatically.
- **Chart palette** (`--chart-1…7`): the categorical data-viz ramp (teal, blue, pink, violet, amber, emerald, red) for recharts fills/strokes. Series colors come from these vars, never inline hexes.

**Dark mode is a token remap, not a redesign.** Every color above has a dark counterpart in `src/app/globals.css` (canvas #0d1117, card #161b26, ink #e6e9ef, brand ramp inverted so #4f83f7 carries actions). Components consume tokens only, so they never change.

### Named Rules
**The Coach's Voice Rule.** Coach Blue appears only where the app acts, asks, or points — buttons, active nav, links, focus, selection. It is never decoration. If a screen is more than ~10% blue, the coach is shouting.

**The Token Rule.** Every color goes through the semantic tokens. Raw hexes and Tailwind ambers are prohibited — one hardcoded color breaks dark mode.

**The On-Accent Rule.** `text-white` is banned. Text or icons sitting on an accent fill (brand, ink, good, bad) use `text-on-accent`, which stays legible when dark mode lightens the fill underneath.

## 3. Typography

**UI Font:** system-ui stack (ui-sans-serif, -apple-system, Segoe UI, Roboto)

**Character:** One well-tuned system sans carries everything — headings, buttons, labels, data. Unpretentious and instantly legible, like neat handwriting on a clipboard; the words carry the warmth.

### Hierarchy
- **Headline** (700, 1.25–1.5rem / text-xl–2xl): page titles and day headers. Used sparingly — one per screen.
- **Title** (600, 0.875rem / text-sm): card headers, exercise names, section labels.
- **Body** (400–500, 0.875rem / text-sm): the working size of the entire app — prose, data, controls.
- **Label** (500, 0.75rem / text-xs): metadata, timestamps, badges.
- **Micro** (500, 0.6875rem / 11px): the floor — mobile tab labels, table micro-headers, tiny badges. Nothing below 11px except chart axis text.

### Named Rules
**The Weight-Not-Size Rule.** The UI lives at text-sm; hierarchy comes from weight (400 → 500 → 600 → 700) and color (ink vs muted), not from inflating font sizes. Big numbers are reserved for the numbers that matter: weights, PRs, e1RMs.

## 4. Elevation

Flat by default. Structure comes from 1px `line` borders on white cards over the gray canvas; `shadow-sm` adds only a whisper of grounding. Real shadows mean one thing: the element is floating above the page — dropdown menus (`shadow-lg`), modals (`shadow-xl`). Depth is never used to decorate a resting surface.

### Shadow Vocabulary
- **Grounding** (`shadow-sm`): every card. Barely perceptible; the border does the work.
- **Floating** (`shadow-lg`): dropdown menus, popovers.
- **Overlay** (`shadow-xl`): modals, paired with a scrim.

### Named Rules
**The Flat-By-Default Rule.** Surfaces are flat at rest. If a shadow is visible from across the room, the element had better be a menu or a modal.

## 5. Components

Friendly and tappable: generous radii, big hit areas, soft shapes — built for thumbs mid-set, welcoming to the household.

### Buttons
- **Shape:** softly rounded (0.5rem inline / 0.75rem for large actions); primary mobile actions run full-width at ~44px+ height (`py-3`).
- **Primary:** Coach Blue (#1d54d6) fill, white text, weight 500–600.
- **Hover / Focus:** fill deepens to #1846b8; keyboard focus gets a 2px Coach Blue Bright outline with 2px offset (global rule).
- **Secondary / Ghost:** `border-line` outline on card background, ink text, `hover:bg-canvas`.
- **Destructive:** Bad red, same shapes — never a new vocabulary for danger.
- **Disabled:** 50–60% opacity, never a color swap.

### Chips / Pills
- **Style:** full-radius, Coach Blue Tint background with Coach Blue text (state: selected/active/badge); warn pair for travel/temp-password badges; good/bad tints for completion states.

### Cards / Containers
- **Corner Style:** rounded-2xl (1rem).
- **Background:** Card white on Canvas gray.
- **Shadow Strategy:** grounding only (`shadow-sm`) — see Elevation.
- **Border:** always 1px `line`.
- **Internal Padding:** 1.25–1.5rem (p-5/p-6).

### Inputs / Fields
- **Style:** 1px `line` border, card background, 0.5rem radius, text-sm, 0.5rem × 0.75rem padding.
- **Focus:** border shifts to Coach Blue Bright (#2f6df6), no ring (text fields are the one exception to the outline rule).
- **Error:** border and message in Bad red; message in text-xs below the field.

### Navigation
- **Desktop:** 56px icon rail, left edge — icon tiles (rounded-xl) that wash Coach Blue Tint + Coach Blue when active, muted otherwise.
- **Mobile:** bottom tab bar with icon + 11px label, safe-area padded, backdrop-blurred card background; active = Coach Blue text.
- **Header:** sticky, semi-transparent card with backdrop blur; wordmark "Strong**Coach**" with the second half in Coach Blue.

### Loading & Feedback (signature)
- **Skeletons, not spinners:** `line`-colored blocks with a soft 1.6s opacity pulse, shaped like the content they replace.
- **Entrance:** a single 150ms fade-up (`animate-fadein`) for newly revealed content — state feedback, not choreography. Honor `prefers-reduced-motion` with instant transitions.

## 6. Do's and Don'ts

### Do:
- **Do** route every color through the semantic tokens (`canvas/card/ink/muted/line/brand/good/bad/warn`) so dark mode stays free.
- **Do** keep touch targets ≥44px in the logging flow — the user has sweaty hands and 90 seconds of rest.
- **Do** put personality in copy and moments (Hank's voice, PR callouts) — sound like a good coach, not a game.
- **Do** use skeletons shaped like the real content for loading, and empty states that teach the next action.
- **Do** hold WCAG 2.1 AA: 4.5:1 body text, visible focus, reduced-motion alternatives for every animation.

### Don't:
- **Don't** ship anything that reads as an "aggro gym brand" — no black/red schemes, no shouty condensed type, no supplement-label energy.
- **Don't** add "gamified fitness app" mechanics — no confetti systems, badges, streaks-as-guilt, or mascot nudges.
- **Don't** drift toward the "corporate SaaS dashboard" — no KPI-tile card grids, gradient heroes, or stock-icon blandness.
- **Don't** let data presentation turn "clinical health portal" — charts are personal and motivating (your PR, your trend), never sterile instrumentation.
- **Don't** use raw hexes or Tailwind palette colors (ambers included) — tokens only. Chart series colors come from `--chart-1…7`.
- **Don't** write `text-white` — it breaks on dark mode's lightened fills. Pair accent fills with `text-on-accent` (The On-Accent Rule).
- **Don't** use side-stripe borders (`border-left` > 1px as accent), gradient text, or decorative glassmorphism; the header's functional backdrop-blur is the only blur.
- **Don't** invent new control shapes — same button, same input, same card vocabulary on every screen.
