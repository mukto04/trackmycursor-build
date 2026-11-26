@AGENTS.md

# CLAUDE.md — TrackMyCursor UI Redesign

## Scope (read first)

This work is a **visual redesign of the landing page and auth pages only**. Nothing else changes.

### In scope

| Area | Files |
|------|-------|
| Landing | `src/app/page.tsx` (render only), `src/app/PremiumLanding.tsx`, `src/app/CompanyDashboardHero.tsx`, `src/app/PricingForm.tsx` (markup only), landing `*.module.css` |
| Auth | `src/app/login/*`, `src/app/signup/*`, `src/app/forgot-password/*`, `src/app/reset-password/*`, `src/app/auth.module.css` |
| New UI | `src/components/shadcn/**`, `src/components/blocks/**`, `src/components/landing/**`, `src/components/auth/**` |
| Styling setup | Tailwind/shadcn config, `src/app/brand.css`, `src/app/globals.css` (additive only; reset already moved into `@layer base`) |

### Out of scope — DO NOT TOUCH

- `src/app/api/**` — all route handlers
- `src/lib/**` — auth, prisma, email, stripe, rate-limit, etc.
- `src/proxy.ts` — auth/role routing
- `src/app/actions/**`, `src/app/**/actions.ts` — server actions
- `prisma/**`, `migrations/**`, `worker/**`, `scripts/**`, `src-tauri/**`, `src/generated/**`
- `src/app/dashboard/**`, `src/app/company-admin/**`, `src/app/superadmin/**`, `src/app/desktop/**`, `src/app/redeem/**`
- Existing `src/components/ui/*` (used by dashboards — leave as is)
- `next.config.mjs`, `vite.config.ts`, `cloudflare.config.ts`, `prisma.config.ts`, `package.json` scripts

If a design change seems to need any of the above: **stop and ask**.

## Functional code freeze rules

Auth forms and `PricingForm.tsx` hold live logic. When restyling them:

- Keep every `fetch(...)` call identical: URL, method, headers, body shape, field names.
- Keep all state (`useState`), effects, handlers, validation, `router.push`/`router.refresh`, `useSearchParams` usage, redirect targets, OTP flow, password toggle behavior.
- Keep input `name`, `type`, `autoComplete`, `required` attributes and the values sent to the API.
- Keep server data loading in `page.tsx` files (e.g. prisma seat-price lookup in `src/app/page.tsx`, `src/app/login/page.tsx`) and `export const dynamic`.
- Keep `Suspense` wrappers around components using `useSearchParams`.
- Keep `'use client'` boundaries where they are; do not convert client ↔ server.
- Allowed: change JSX structure, classNames, wrapper elements, copy text, icons, layout, swap raw elements for shadcn components **if props/behavior stay equal**.
- Preferred pattern: extract logic into a hook (`useLoginForm`, `useSignupForm`) by moving code verbatim, then render with presentational components. Moving is fine; rewriting is not.

After each change, diff-check: no edits under protected paths, no changed request payloads.

## Stack facts

- Next.js 16 (App Router, `src/` dir, `@/*` → `src/*`). Read `node_modules/next/dist/docs/` before using any Next API — APIs differ from older versions. `middleware` is now `proxy.ts`.
- React 19. TypeScript strict.
- Also builds via vinext/Vite (`vite.config.ts`) for Cloudflare — styling setup must work in both Next and Vite builds.
- `.npmrc` has `legacy-peer-deps=true`.
- Current styling: CSS Modules + CSS variables in `src/app/globals.css`. Font: Outfit (`--font-outfit`). Brand green `--brand-default: #14b268`.
- Windows dev machine: **filesystem is case-insensitive**.

## shadcn/ui setup

Installed (Tailwind v4 + shadcn, `components.json` at root). Original setup rules:

1. Install Tailwind v4 (`tailwindcss`, `@tailwindcss/postcss`) + `postcss.config.mjs`. Verify vinext/Vite build still picks it up.
2. Run `npx shadcn@latest init`. In `components.json` set aliases:
   ```json
   "aliases": {
     "components": "@/components",
     "ui": "@/components/shadcn",
     "utils": "@/lib/utils",
     "hooks": "@/hooks"
   }
   ```
   **Never** generate into `src/components/ui/` — `button.tsx` would clash with existing `Button.tsx` on Windows.
3. `src/lib/utils.ts` (the `cn()` helper) is the single allowed new file in `src/lib/`.
4. **No global preflight.** Dashboards rely on current global CSS. Import Tailwind layers without preflight:
   ```css
   @import "tailwindcss/theme.css" layer(theme);
   @import "tailwindcss/utilities.css" layer(utilities);
   ```
   Put any base resets inside a landing/auth wrapper class instead of `body`/`*`.
5. Map shadcn tokens to existing brand vars (`--primary` → brand green, `--radius` → `--radius-lg`, font → `--font-outfit`). One source of truth for colors.
6. Add components with CLI only (`npx shadcn@latest add button input label card form ...`). Don't hand-write primitives that shadcn provides.
7. Blocks: start from shadcn blocks (`login-0x`, `signup-0x`, hero/feature/pricing/faq/footer patterns), then adapt into our folders. Don't paste blocks inline in pages.

### As built (current state)

- Tailwind v4 via `postcss.config.mjs`; brand stylesheet is `src/app/brand.css` (imported by landing/auth components, **not** layout).
- `globals.css` reset now lives in `@layer base` — required, otherwise its unlayered `* { padding:0; margin:0; font-family }` beats every Tailwind utility.
- Layer order `theme, base, components, utilities` declared at top of both `globals.css` and `brand.css`.
- Brand tokens are namespaced `--tmc-*` (legacy `premium-landing.module.css` defines unlayered `:root { --primary }`). Mapped to Tailwind colors in `@theme inline`. Never define bare `--primary`/`--border` etc.
- Landing/auth roots must carry `className={cn('tmc', brandFontVars, ...)}`. Portaled UI (Sheet, Dialog, Popover content) must also get `tmc` + `brandFontVars` since it renders outside the root.
- shadcn CLI bug seen: it wrote `import { cn } from "cn"` and installed npm package `cn`. After every `shadcn add`: fix import to `@/lib/utils`, `npm uninstall cn` if it reappears.
- Ancestors of sticky headers must use `overflow-x: clip`, not `hidden`.

## Design system

### Color — from logo (`public/images/trackmycursor-logo.png`)

| Token | Hex | Use |
|-------|-----|-----|
| `ink` | `#17281F` | Text, strong borders, dark surfaces |
| `mint` (`primary`) | `#1DD681` | CTA fills, accents. Text on mint = `ink` (never white — fails contrast) |
| `mint-hover` | `#19C979` | CTA hover |
| `mint-deep` | `#0EA362` | Green text/icons on white, focus ring |
| `mint-wash` | `#E9FBF2` | Tinted backgrounds, `accent` |
| `line` | `#DDE3DF` | 1px grid rules / borders |
| `muted` | `#F1F4F2` | Hover fill for cells |

Use Tailwind names (`bg-primary`, `text-ink`, `border-line`, `text-mint-deep`). No raw hex in components. No gradients, no colored glows.

### Type

Two families only — Fira Sans + Inter.

- **Fira Sans** (`font-display`, `--font-fira`) — headings (auto on `h1–h6`), nav labels, buttons/CTAs, numeric indices (`tabular-nums`). Weights 500/600/700/800. Headings 700–800, tracking `-0.01em`.
- **Inter** (`font-sans`, default inside `.tmc`, `--font-inter`) — body copy, form fields, helper/error text. Variable weight.
- `font-mono` = system monospace stack only (code snippets). No third webfont.
- Loaded via `next/font` in `src/components/landing/fonts.ts` (`brandFontVars`). Outfit stays for dashboards only.

### Boxy pattern

- Corners: `rounded-box` (4px) or `rounded-none`. No pill shapes, no `rounded-xl+`.
- Structure with **1px `border-line` rules**, not shadows. Sections/containers framed by `border-x`; cells split by `border-l`/`border-r`.
- Interactive cells fill the full cell height; hover = `bg-muted` fill (150ms), not lift/shadow.
- Primary CTA = solid mint block flush to its cell edge, `ArrowUpRight` icon nudge on hover.
- Mobile lists = full-width rows with `border-b`, min height 56px, mono index prefix.
- Icons: `lucide-react` only, `size-4`/`size-5`. No emoji as icons.

### Reference implementation

`src/components/landing/site-header.tsx` — follow it for new sections.

## Component architecture

```
src/components/
  shadcn/        # shadcn primitives (CLI-generated, minimal edits)
  blocks/        # composed sections, reusable across pages
    section.tsx          # <Section> wrapper: fluid padding + container
    section-header.tsx   # eyebrow / title / description
  landing/       # landing sections: hero, logos, features, how-it-works,
                 # pricing, testimonials, faq, cta, navbar, footer
  auth/          # auth-shell (split layout), auth-card, auth-header,
                 # password-input, otp-input, form-message, social-divider
```

Rules:
- One component per file, kebab-case filenames, named exports.
- Pages compose sections; sections compose blocks; blocks compose shadcn primitives.
- Content (feature lists, FAQ items, pricing copy) lives in typed arrays (`landing/content.ts`), not hardcoded in JSX.
- Props over duplication: variants via `cva` (shadcn style), merge classes with `cn()`.
- Server components by default; `'use client'` only on leaf components needing state/effects/events.
- All auth pages share one `AuthShell` layout — no per-page layout copies.
- Remove dead CSS Modules only once nothing imports them.

## Responsive fluid design

Mobile-first. Fluid scale, not breakpoint jumps.

- **Typography**: `clamp()` scale. Define tokens once, e.g.
  ```css
  --text-fluid-sm:  clamp(0.875rem, 0.83rem + 0.2vw, 1rem);
  --text-fluid-base: clamp(1rem, 0.95rem + 0.25vw, 1.125rem);
  --text-fluid-xl:  clamp(1.5rem, 1.2rem + 1.5vw, 2.25rem);
  --text-fluid-hero: clamp(2.25rem, 1.5rem + 3.75vw, 4.5rem);
  ```
- **Spacing**: fluid section padding (`--space-section: clamp(3rem, 2rem + 5vw, 7rem)`), fluid gutters (`clamp(1rem, 0.5rem + 2.5vw, 2rem)`).
- **Layout**: CSS grid with `repeat(auto-fit, minmax(min(100%, 18rem), 1fr))` for card grids; Tailwind container queries (`@container`, `@md:`) for components that live in varying widths. Breakpoint prefixes only for structural switches (e.g. nav collapse, auth split panel at `lg`).
- **Containers**: max width `~72rem` content, `~28rem` auth card, `~65ch` text blocks.
- **Media**: `next/image` with `sizes`, `aspect-ratio` to avoid CLS.
- Test widths: 320, 375, 768, 1024, 1280, 1536+. No horizontal scroll at 320.
- Touch targets ≥ 44px. Mobile nav uses shadcn `Sheet`.

## Accessibility & quality

- Semantic landmarks (`header`, `nav`, `main`, `section` with headings, `footer`). One `h1` per page.
- Every input has a `<Label>`; errors linked via `aria-describedby`; form status messages in `aria-live` region.
- Visible focus rings (shadcn `ring` tokens). Contrast WCAG AA.
- Respect `prefers-reduced-motion` for all animations.
- Dark mode via `.dark` class tokens if added — must not affect dashboard pages.

## Verification checklist (each PR)

1. `npm run lint` passes.
2. `npm run build` passes (and `npm run build:vinext` if Tailwind/PostCSS config changed).
3. `git diff --stat` shows no files under out-of-scope paths.
4. Manually test: login, signup (incl. OTP send/resend), forgot password, reset password, pricing trial/checkout buttons — same network requests as before.
5. Dashboards (`/dashboard`, `/company-admin`, `/superadmin`) look unchanged.
6. Check landing + auth at all test widths.

## Git

- Work on feature branches off `koushik-dev`; do not commit to `main`.
- Commit only when asked.
