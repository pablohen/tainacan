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
Astryx v0.7.32 · 180 components
CLI: run every command as `bunx astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";
  reset.css makes the page follow the OS light/dark setting. Existing app whose own colors don't follow it (no light-dark() or prefers-color-scheme): add :where(html:not([data-theme])) { color-scheme: light } after the imports, plus .dark { color-scheme: dark } if it puts .dark on <html>. A <Theme> doesn't change the app's own colors.

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.
When asked to share a page as one file, run `astryx experimental export <page.tsx>`: the file opens anywhere and its controls work; `--reverse` gets the source back.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then tokens (var(--color-*|--spacing-*|--radius-*)). No raw hex/px. No StyleX/Tailwind compiler here — don't use xstyle/utility classes directly. Some templates use StyleX and need a compiler plugin; see `astryx docs styling-overview`.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any raw <div>/<span>, imported .css/@apply, or hardcoded #hex/px with the component or a token.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->
