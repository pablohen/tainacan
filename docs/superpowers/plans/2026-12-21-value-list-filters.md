# Value-List Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show museums' Checkbox, Selectbox, and Taginput filters in the "Filtros" panel through one searchable control with item counts.

**Architecture:** Add Tainacan's facets endpoint to the generated client. Keep all decisions in small tested modules (parameters, option mapping, search source), with a thin Astryx `Tokenizer` component on top. Selected values use the existing `filters` URL parameter and become `metaquery` `IN` clauses.

**Tech Stack:** Next.js 16.5, React 19.3, Astryx 0.7.32, TanStack Query 5, Orval 8.55, Zod 4, Vitest 5, Bun.

**Spec:** [2026-12-21-value-list-filters-design.md](../specs/2026-12-21-value-list-filters-design.md)

## Global Constraints

- UI copy in Brazilian Portuguese; code, comments, and commits in English.
- Never hand-edit `src/schemas/generated/` or `src/services/generated/`; run `bun run codegen:tainacan`.
- Astryx components only, imported from `@astryxdesign/core/*`; no raw `<div>`, hex, or px.
- First page: 20 values. Search debounce: 300 ms. Skip counts on the first page above 10,000 items; searches always request counts.
- Exact copy: "Nenhum valor disponível", "Nenhum valor encontrado", "Não foi possível carregar os valores".
- Other active filters do not narrow the values.
- The URL format of `filters` does not change.
- Vitest runs `src/**/*.test.ts` in Node without a DOM, so logic worth testing lives outside components.
- Commit steps run only once the user has authorized commits for this work.

## Review Focus

- A value containing a colon, such as `Projeto: Catalogação`: removing its chip removes only that value (Task 3).
- Typing quickly: a cancelled request never shows the error message (Task 4).
- A facet entry with a `null` or empty value: it is left out, not shown as "null" (Task 2).
- A shared link whose label lookup fails or omits a value: the raw value is shown and the filter still applies (Tasks 2 and 3).
- A collection whose `total_items` is a number, text, an object, or missing: size detection does not crash (Task 2).

## File Structure

| File | Responsibility |
| --- | --- |
| `scripts/tainacan-api-paths.json`, `scripts/tainacan-schema-overrides.json`, `orval.config.ts` | Generator inputs |
| `src/schemas/tainacan.ts`, `src/services/tainacanMutator.ts` | Facets validation |
| `src/utils/facetOptions.ts` (new) | Parameters, response mapping, size rule |
| `src/services/facets.ts` (new) | Calls the right generated function |
| `src/utils/tainacanFilters.ts` | `"options"` family and `IN` clause |
| `src/utils/activeStateChips.ts` | Chips for the new family |
| `src/utils/facetSearchSource.ts` (new) | Async source for `Tokenizer` |
| `src/hooks/useActiveFacetLabels.ts` (new) | Labels for selected values |
| `src/components/OptionsFilterControl.tsx` (new) | The control |
| `src/components/MuseumFiltersPanel.tsx`, `src/app/[museumId]/page.tsx` | Wiring |

---

### Task 1: Regenerate the client with the installed Orval

**Files:**
- Modify: `src/schemas/generated/`, `src/services/generated/` (generated)

**Interfaces:**
- Produces: generated functions whose last argument is `TainacanRequestInit`, so callers can pass `params`.

- [ ] **Step 1: Run codegen**

Run: `bun run codegen:tainacan`
Expected: "Tainacan schema and API codegen complete."

- [ ] **Step 2: Confirm the item-list patches still applied**

Run: `grep -nE "listItemsResponse>\('/items'|listCollectionItemsResponse>\(\`/collection" src/services/generated/items/items.ts`
Expected: 2 lines. Fewer means the replacements in `scripts/codegen-tainacan.ts` no longer match, which breaks filters silently.

- [ ] **Step 3: Verify**

Run: `bun run check` and `bun run test:api`
Expected: both pass.

- [ ] **Step 4: Commit**

`chore(codegen): regenerate Tainacan client with Orval 8.55`

---

### Task 2: Facets endpoint, validation, and option mapping

**Files:**
- Modify: `scripts/tainacan-api-paths.json`, `scripts/tainacan-schema-overrides.json`, `orval.config.ts`, `src/schemas/tainacan.ts`, `src/types/tainacan.ts`, `src/services/tainacanMutator.ts`, `scripts/smoke-test-schemas.ts`
- Create: `src/utils/facetOptions.ts`, `src/services/facets.ts`
- Test: `src/schemas/tainacan.test.ts`, `src/utils/facetOptions.test.ts`

**Interfaces:**
- Produces, in `src/schemas/tainacan.ts` and `src/types/tainacan.ts`: `GetFacetsResponseSchema`, `type GetFacetsResponse`
- Produces, in `src/utils/facetOptions.ts`:

```ts
export type FacetOption = { value: string; label: string; count: number | null };
export type FacetLabelMap = Record<string, Record<string, string>>; // filterId → value → label
export const FACET_PAGE_SIZE = 20;
export const FACET_COUNT_ITEM_LIMIT = 10_000;
export function toFacetOptions(response: GetFacetsResponse): FacetOption[];
export function buildFacetParams(input: { search: string; withCounts: boolean }): Record<string, unknown>;
export function buildSelectedFacetParams(metadatumId: number, values: string[]): Record<string, unknown>;
export function getPublishedItemCount(collections: TainacanCollection[], collectionId: number | null): number | null;
export function shouldCountFacetItems(itemCount: number | null): boolean;
```

- Produces, in `src/services/facets.ts`:

```ts
export type FacetTarget = { museumId: string; collectionId: number | null; metadatumId: number };
export function fetchFacetOptions(target: FacetTarget, params: Record<string, unknown>, signal?: AbortSignal): Promise<FacetOption[]>;
```

- [ ] **Step 1: Write the failing tests**

`src/schemas/tainacan.test.ts`:

```ts
it("accepts the facet value types museums return", () => {
	const values = [
		{ value: "Localizado", label: "Localizado", total_items: 470 },
		{ value: 1945, label: 1945, total_items: "17" },
		{ value: "001", label: "001", total_items: null },
		{ value: null, label: null },
	];
	expect(GetFacetsResponseSchema.safeParse({ values, last_term: "" }).success).toBe(true);
});
```

`src/utils/facetOptions.test.ts`:

```ts
expect(
	toFacetOptions({
		values: [
			{ value: "image/jpeg", label: "Imagem/jpeg", total_items: "90" },
			{ value: 1945, label: 1945, total_items: null },
			{ value: "sem-rotulo", label: null },
			{ value: null, label: null },
			{ value: "", label: "" },
		],
	}),
).toEqual([
	{ value: "image/jpeg", label: "Imagem/jpeg", count: 90 },
	{ value: "1945", label: "1945", count: null },
	{ value: "sem-rotulo", label: "sem-rotulo", count: null },
]);

expect(buildFacetParams({ search: "", withCounts: true })).toEqual({ offset: 0, number: 20 });
expect(buildFacetParams({ search: " vaso ", withCounts: false })).toEqual({
	offset: 0, number: 20, search: "vaso", count_items: 0,
});

expect(buildSelectedFacetParams(5, ["a:b", "c"])).toEqual({
	offset: 0, number: 2, count_items: 0, getSelected: 1,
	current_query: { metaquery: [{ key: 5, value: ["a:b", "c"], compare: "IN" }] },
});

// getPublishedItemCount: collection fixtures need only id, name, slug, total_items
// ids 1–4 with total_items { publish: 100 }, { publish: "50" }, 7, undefined
expect(getPublishedItemCount(collections, 1)).toBe(100);
expect(getPublishedItemCount(collections, 2)).toBe(50);
expect(getPublishedItemCount(collections, 3)).toBe(7);
expect(getPublishedItemCount(collections, 4)).toBeNull();
expect(getPublishedItemCount(collections, null)).toBe(157); // "Todos": sum of known sizes
expect(getPublishedItemCount([], null)).toBeNull();

expect(shouldCountFacetItems(null)).toBe(true);
expect(shouldCountFacetItems(10_000)).toBe(true);
expect(shouldCountFacetItems(10_001)).toBe(false);
```

- [ ] **Step 2: Run them**

Run: `bunx vitest run src/schemas src/utils/facetOptions.test.ts`
Expected: FAIL, missing exports.

- [ ] **Step 3: Extend the generator inputs and regenerate**

- Add `/facets/{metadatum_id}` and `/collection/{collection_id}/facets/{metadatum_id}` to the paths file: tag `facets`, path parameters only, `200` returning `#/components/schemas/facets`, other responses copied from `/taxonomy/{taxonomy_id}/terms`. Set `operationId` to `listFacets` and `listCollectionFacets`.
- Add to `replaceSchemas`: `facet_value`, with `value` and `label` typed `["string", "integer", "number", "null"]` and `total_items` typed `["integer", "string", "null"]`; and `facets`, an object with `values` (array of `facet_value`) and `last_term` (any type).
- In `orval.config.ts`, add `facet_value` and `facets` to `schemaFilter.schemas` and `facets` to `tags`.
- Run `bun run codegen:tainacan`.

Query parameters are left out of the paths on purpose. `fetchFacetOptions` passes them through the request's `params`, because Orval's URL builder flattens the nested `current_query`.

- [ ] **Step 4: Implement**

- `GetFacetsResponseSchema`: the generated facets schema with `values` required.
- `getResponseSchema` in the mutator returns it when the address includes `/facets/`.
- `src/utils/facetOptions.ts` as declared above.
- `fetchFacetOptions` calls `listFacets` when `collectionId` is `null`, otherwise `listCollectionFacets`, with `{ ...tainacanRequestInit(museumId), params, signal }`, and maps through `toFacetOptions`.

- [ ] **Step 5: Add a live check**

In `scripts/smoke-test-schemas.ts`, after the generated filters check, find the first filter whose type ends in `Checkbox`, `Selectbox`, or `Taginput` and is not a taxonomy type. Call `fetchFacetOptions` for it and log the count. Museu Casa da Princesa has such a filter, so throw if neither museum yields one.

- [ ] **Step 6: Verify**

Run: `bunx vitest run`, `bun run typecheck`, `bun run test:api`
Expected: all pass, and the live test logs at least one facet line.

- [ ] **Step 7: Commit**

`feat(filters): add Tainacan facets endpoint to the API client`

---

### Task 3: Filter logic and chips

**Files:**
- Modify: `src/utils/tainacanFilters.ts`, `src/utils/activeStateChips.ts`
- Test: `src/utils/tainacanFilters.test.ts`, `src/utils/activeStateChips.test.ts` (new)

**Interfaces:**
- Consumes: `FacetLabelMap` from Task 2.
- Produces: `FilterFamily` gains `"options"`; `buildActiveStateChips` accepts optional `facetLabels?: FacetLabelMap`.

- [ ] **Step 1: Write the failing tests**

Fixtures use the full class names the API returns, such as `Tainacan\\Filter_Types\\Checkbox`.

```ts
// getFilterFamily
// Checkbox, Selectbox, Taginput → "options"
// TaxonomyCheckbox, TaxonomySelectbox, TaxonomyTaginput → "taxonomy"
// Autocomplete → "text"; Numeric_Interval, Date_Interval → "interval"
// Numeric, Date → "unsupported"

// def: { id: 10, name: "Situação", collection_id: 1, metadatum_id: "55", filter_type: Checkbox }
expect(buildFilterQueryParams({ "10": ["Localizado", "Extraviado"] }, [def])).toEqual({
	metaquery: [{ key: 55, value: ["Localizado", "Extraviado"], compare: "IN" }],
});
// With a taxonomy filter also active: both taxquery and metaquery are present.

// sanitizeFiltersState with [def]
// { "10": ["Localizado"] } → unchanged
// { "10": [] }, { "10": "Localizado" }, { "10": { min: "1" } } → null

const chips = buildActiveStateChips({
	search: "", collectionId: null, collections: [], sort: null, filterDefs: [def],
	filters: { "10": ["image/jpeg", "Projeto: Catalogação"] },
	facetLabels: { "10": { "image/jpeg": "Imagem/jpeg" } },
});
expect(chips.map((c) => c.label)).toEqual([
	"Situação: Imagem/jpeg",
	"Situação: Projeto: Catalogação", // no label: raw value
]);

const facet = parseFacetChipId(chips[1].id);
expect(facet).toEqual({ filterId: "10", termId: "Projeto: Catalogação" });
expect(removeFacetFromFilters({ "10": ["image/jpeg", "Projeto: Catalogação"] }, "10", facet?.termId))
	.toEqual({ "10": ["image/jpeg"] });
```

- [ ] **Step 2: Run them**

Run: `bunx vitest run src/utils`
Expected: FAIL on the `"options"` cases.

- [ ] **Step 3: Implement**

Test for taxonomy first, then match the last segment of the class name exactly. One chip per value, as for taxonomy filters. Extend the exhaustive `switch` in `valueMatchesFamily`.

- [ ] **Step 4: Run them**

Run: `bunx vitest run src/utils` and `bun run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

`feat(filters): support value-list filters in queries and chips`

Between this commit and Task 5 the panel counts these filters as supported but renders nothing for them. Do not ship this task alone.

---

### Task 4: Search source

**Files:**
- Create: `src/utils/facetSearchSource.ts`
- Test: `src/utils/facetSearchSource.test.ts`

**Interfaces:**
- Consumes: `FacetOption`, `buildFacetParams` from Task 2; types `SearchableItem` and `SearchSource` from `@astryxdesign/core/Typeahead`.
- Produces:

```ts
export type FacetItem = SearchableItem<{ count: number | null }>; // id = value
export type FacetSourceStatus = "ready" | "empty" | "error";
export function createFacetSearchSource(input: {
	fetchOptions: (params: Record<string, unknown>, signal: AbortSignal) => Promise<FacetOption[]>;
	countOnFirstPage: boolean;
	onStatus: (status: FacetSourceStatus) => void;
}): SearchSource<FacetItem>;
```

- [ ] **Step 1: Write the failing tests**

With `fetchOptions` as a `vi.fn()`:

| Test | Assertion |
| --- | --- |
| first list maps options | `bootstrap()` gives `{ id: "a", label: "A", auxiliaryData: { count: 2 } }`; status `"ready"` |
| first list honours the size rule | with `countOnFirstPage: false`, params include `count_items: 0` |
| search always counts | with `countOnFirstPage: false`, `search("vaso")` params have `search: "vaso"` and no `count_items` |
| empty first list | returns `[]`; status `"empty"` |
| empty search | returns `[]`; status `"ready"`, never `"empty"` |
| failure | rejected fetch gives `[]`; status `"error"` |
| retry after failure | a second `bootstrap()` fetches again; status `"ready"` |
| first list is reused | two successful `bootstrap()` calls fetch once |
| cancelled request is silent | start `search("a")`, then `search("ab")`: the first signal is aborted, its rejection returns `[]`, and `"error"` is never reported |

- [ ] **Step 2: Run them**

Run: `bunx vitest run src/utils/facetSearchSource.test.ts`
Expected: FAIL, module missing.

- [ ] **Step 3: Implement**

One `AbortController` per request; `cancel()` and each new request abort the previous one. Detect cancellation with `signal.aborted`, not the error type, because the mutator wraps every failure in `TainacanApiError`.

- [ ] **Step 4: Run them**

Expected: PASS.

- [ ] **Step 5: Commit**

`feat(filters): add async search source for facet values`

---

### Task 5: Control, labels, and wiring

**Files:**
- Create: `src/components/OptionsFilterControl.tsx`, `src/hooks/useActiveFacetLabels.ts`
- Modify: `src/components/MuseumFiltersPanel.tsx`, `src/app/[museumId]/page.tsx`

**Interfaces:**
- Consumes: everything above.
- Produces:

```ts
export function useActiveFacetLabels(
	museumId: string,
	collectionId: number | null,
	filterDefs: TainacanFilter[],
	filters: FiltersState | null,
): FacetLabelMap;

export function OptionsFilterControl(props: {
	museumId: string;
	collectionId: number | null;
	filter: TainacanFilter;
	itemCount: number | null;
	value: string[];
	labels: Record<string, string>;
	onChange: (next: string[]) => void;
}): React.ReactNode;
```

`MuseumFiltersPanelProps` gains `collectionId: number | null`, `itemCount: number | null`, and `facetLabels: FacetLabelMap`.

- [ ] **Step 1: Implement `useActiveFacetLabels`**

Follow `useActiveTaxonomyTermLabels`: `useQueries`, one query per active `"options"` filter, key `["facet-labels", museumId, collectionId, metadatumId, sortedValues]`, using `buildSelectedFacetParams`. Missing or failed lookups are simply absent from the map.

- [ ] **Step 2: Implement `OptionsFilterControl`**

`Tokenizer` with:

| Prop | Value |
| --- | --- |
| `label` | `filter.name` |
| `placeholder` | "Buscar valores..." |
| `size` | `sm` |
| `hasEntriesOnFocus`, `hasClear` | on |
| `maxMenuItems` | `FACET_PAGE_SIZE` |
| `debounceMs` | 300 |
| `emptySearchText` | "Nenhum valor encontrado" |
| `description` | "Nenhum valor disponível" when status is `"empty"` |
| `status` | `{ type: "error", message: "Não foi possível carregar os valores" }` when status is `"error"` |
| `renderItem` | label and, when the count is not `null`, `(470)` formatted for `pt-BR` |

- Memoize the source on museum, collection, metadatum id, and the counting rule. A new source on every render would refetch on every focus.
- Selected tokens take their label from the item just picked, then `labels`, then the raw value.
- Return `null` if `getMetadatumId(filter)` is `null`.

- [ ] **Step 3: Wire it up**

- The panel renders the control for the `"options"` family, keyed by filter id.
- The page calls the hook, passes `facetLabels` to the panel and to `buildActiveStateChips`, and passes `getPublishedItemCount(collections, collection)` as `itemCount`.

- [ ] **Step 4: Run the full check**

Run: `bun run check` and `bun run test:api`
Expected: both pass.

- [ ] **Step 5: Check in the browser**

Against a production build:

| Museum | Expected |
| --- | --- |
| Museu das Bandeiras | A short list with counts; picking a value filters items to that count |
| Museu Histórico Nacional | On its largest collection, the first list loads without counts and without an error; search shows counts |
| Museu das Missões | "Imagem/jpeg" on the token and the chip, before and after a reload |
| UNIPAC/FUPAC | The filter without values shows "Nenhum valor disponível" after focus |
| Museu de Arte de Santa Catarina | A value filter works on "Todos" |

Also confirm: a blocked facets request shows the error text while items still load; switching collections clears the filter as before; the control works by keyboard and at 375 px width; the console has no errors.

- [ ] **Step 6: Commit**

`feat(filters): show Checkbox, Selectbox and Taginput filters`
