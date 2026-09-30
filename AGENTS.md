# AGENTS.md

Personal aggregator for external [Tainacan](https://tainacan.org/) (WordPress) museum APIs. No custom backend — collection data comes from museum REST endpoints in `src/utils/museums.ts`. Live site: https://tainacan.vercel.app.

Language: UI strings in **Brazilian Portuguese** (`pt-BR`); code, comments, and commits in English.

## Boundaries

**Never**

- Invent museum API URLs
- Hand-edit `src/services/generated/` — regenerate with `bun run codegen:tainacan`
- Commit secrets or `.env` files
- Assume the README stack is current without checking `package.json`
- Reintroduce Tailwind, shadcn/ui, framer-motion, or direct lucide-react imports for app UI

**Ask first**

- Removing museums from the registry
- Changing public routes
- Introducing a real backend or auth

**Before claiming done:** `bun run check` (typecheck + lint + test + build).

## Superpowers

Always use Superpowers skills when one applies. Repo-specific rules:

- **Plan gate:** run brainstorming before Plan mode or any implementation plan; do not plan, scaffold, or implement until the design is approved.
- **Docs on disk:** specs → `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`, plans → `docs/superpowers/plans/YYYY-MM-DD-<feature-name>.md`.
- User instructions and this file outrank Superpowers when they conflict.

## Commands

Package manager: **Bun** (Next.js runs via `bun --bun`).

```bash
bun run dev                    # development server
bun run build / start          # production build / server
bun run check                  # typecheck + lint + test + build
bun run typecheck              # tsc --noEmit
bun run lint                   # biome check .
bun run biome:fix              # biome auto-fix
bun run test                   # vitest unit tests
bun run test:api               # live API smoke (network)
bun run codegen:tainacan       # regenerate from vendor/ OpenAPI
bun run codegen:tainacan:sync  # fetch upstream spec + regenerate
bun run astryx <cmd>           # Astryx CLI (components, templates, theme)
```

Lefthook pre-commit runs `biome check` on staged files.

## Architecture

- Fetch through Orval-generated hooks in `src/services/generated/` with `request: { museumId }` and `tainacanMutator`; validate with Zod in `src/schemas/tainacan.ts`. No inline Axios in components.
- Add museums only in `src/utils/museums.ts` (no env-based API config).
- Client lists: React Query. Item detail: server `await` then client presenter.
- Client persistence: localStorage contexts (mirror `FavoritesContext`).
- URL query state: `nuqs`.
- Page shell: Astryx `AppShell` via `AppChrome` (TopNav + SideNav + content). Theme locked to light.
- Prefer Astryx primitives from `@astryxdesign/core/*`.
- Tests: colocated `*.test.ts` next to the source (vitest).
- Biome: tabs, double quotes. Path alias `@/*` → `src/*`.

## Layout

```
src/app/           App Router pages
src/components/    App UI (AppChrome + domain components)
src/contexts/      Client state (localStorage contexts)
src/services/      Orval-generated API + tainacanMutator
src/schemas/       Zod schemas (API response source of truth)
src/types/         Domain / inferred types
src/utils/         Museum registry, helpers
```

## Commits

Only when asked. Never amend or push unless asked.

Atomic Conventional Commits — one logical change each: `type(scope): imperative summary`
Types: `feat`, `fix`, `refactor`, `docs`, `style`, `chore`, `perf`, `test`, `ci`. Example: `fix(item): handle missing document image gracefully`

## Astryx

Block below is auto-generated (`astryx upgrade`) — don't edit it by hand. In this repo: use `bun run astryx` for the CLI; SETUP is already done in `src/styles/globals.css`.

<!-- ASTRYX:START -->
Astryx v0.6.2 · 164 components
CLI: run every command as `bunx astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in your app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

WORKFLOW — discover, don't guess. Before writing UI:
1. `astryx build "<idea>"` — START HERE: returns a kit (closest [page] + [block]s + [component]s). No args = full playbook.
2. `astryx template <name> [--skeleton]` — scaffold the [page]/[block]s it named, or study their layout. Templates are reference code.
3. `astryx component <Name>` — props + examples for every component you use.

RULES:
- No <div> — components do all layout/spacing, page frame included.
- Frame first: read `astryx docs layout` before writing any page or screen — page frame, region widths, breakpoint behavior.
- Dense data = rows (Table, List/Item), never Card-wrapped list items; Card is for standalone widgets. Status = StatusDot/Token; Badge = counts only.
- Custom styling: component props first; else style/className with tokens — var(--color-*|--spacing-*|--radius-*). No raw hex/px. (No StyleX/Tailwind compiler here — don't use xstyle/utility classes.)
- Tokens for every value (`astryx docs tokens`). Brand/accent belongs in the theme (`astryx theme list` / `theme add <slug>`, or `astryx theme template` for a custom one) — never override --color-* in :root.
- SELF-CHECK before you finish: re-read the file and replace any raw <div>/<span> layout, imported .css/@apply, or hardcoded value (#hex, 16px) with the component or a token (var(--color-*|--spacing-*|…)). If unsure a component/prop exists, run `astryx component <Name>` / `astryx search "<thing>"`; don't hand-roll CSS.

MORE CLI:
  search "<query>"   find any component / hook / doc / template / block
  component --list   164 components by category
  template --list    page + block recipes
  docs <topic>       browser-support, cli-integrations, color, elevation, getting-started, icons, illustrations, internationalization, layout, migration, motion, principles, shape, spacing, styling-libraries, styling, theme, tokens, typography, working-with-ai
  swizzle <Name>     eject component source for deep customization
  upgrade --apply    run after any Astryx or integration dependency bump
<!-- ASTRYX:END -->
