# Value-List Filters Design

Date: 2026-12-21
Status: Approved

## Goal

Show the Checkbox, Selectbox, and Taginput filters that museums have already
configured in Tainacan but our "Filtros" panel hides, with one shared control
that lists each filter's real values and how many items have each one.

## Why

We support 7 of Tainacan's 14 filter types. Across the 30 registered museums
that responded on 2026-12-21, 102 of 374 configured filters were hidden,
affecting 27 museums. These three types are 99 of the 102.

| Filter type | Hidden filters | Museums |
| --- | --- | --- |
| Checkbox | 59 | 20 |
| Selectbox | 29 | 7 |
| Taginput | 11 | 10 |

Filters inherited by several collections are counted once per collection.

## Decisions

"Agreed" was settled in conversation. "Proposed" is a call made in this
document and accepted when the design was approved.

| Topic | Choice | Source |
| --- | --- | --- |
| Scope | Checkbox, Selectbox, Taginput | Agreed |
| Control | One shared control for all three | Agreed |
| Item counts | Shown next to each value | Agreed |
| Component | Astryx `Tokenizer`: it can search a remote source, `MultiSelector` only filters options it already has | Proposed |
| Selection | Several values for all three types, including Selectbox (single-choice in Tainacan) | Proposed |
| Long lists | First 20 values on focus, server search for the rest, no "load more" | Proposed |
| Loading | Values load when the field gets focus, not when the panel opens | Proposed |
| Counts on large collections | Left out above 10,000 items | Proposed |
| Effect of other active filters | None: values and counts describe the whole collection | Agreed, see Narrowing |

## Out of scope

- The other types we hide: Numeric (3 filters), and Date, Dates Intersection,
  and Numerics Intersection, which none of those museums use
- Counts on taxonomy filters, Autocomplete suggestions, date pickers
- New routes, or changes to cards, item detail, sorting, or favorites

## User experience

1. The filter appears in the "Filtros" panel, labelled with its Tainacan name,
   in the order the API returns it.
2. Focusing the field lists up to 20 values, such as "Localizado (470)".
3. Typing searches all values on the museum's server.
4. Picking a value adds a token, updates the URL, and returns to page 1. Several
   values in one filter mean "any of these". Different filters combine as "and".
5. Each value also appears in the active chip strip and can be removed there.

| State | Behavior |
| --- | --- |
| Loading | The control's own busy state |
| Filter has no values | "Nenhum valor disponível" below the field, after the first focus |
| Search finds nothing | "Nenhum valor encontrado" |
| Request fails | Field status "Não foi possível carregar os valores"; the item list and other filters keep working, and the next focus or search tries again |

Filters with no values stay visible. Hiding them would mean querying every
filter as soon as the panel opens.

## API

The facets endpoint, which we do not call today:

- `GET /collection/{collection_id}/facets/{metadatum_id}` with a collection selected
- `GET /facets/{metadatum_id}` on "Todos"

| Parameter | Use |
| --- | --- |
| `offset=0`, `number=20` | First page |
| `search` | Text typed by the user |
| `count_items=0` | Leave out counts |
| `getSelected=1` with `current_query[metaquery]` | Fetch labels for values already selected |

Response: `{ values: [{ value, label, total_items, type, ... }], last_term }`.
`total_items` is `null` when counts are off.

Item filtering uses the existing `metaquery` parameter:

```
{ key: <metadatum_id>, value: ["Localizado", "Extraviado"], compare: "IN" }
```

### What was checked live

- The endpoint answered, with the cross-origin header browsers need, for one
  filter of each of these types in every reachable museum that has them.
- Filtering by a returned value matched its count in every case but one (see
  Known limits). Filtering by two values with `IN` returned their sum.
- `search`, paging, the "Todos" address, and `getSelected` all work.

### Speed on large collections

| Collection | Items | With counts | Without counts | Search with counts |
| --- | --- | --- | --- | --- |
| Museu da Inconfidência | 4,699 | 1.4 s | 0.9 s | 0.8 s |
| Oi Futuro | 16,046 | 5.1 s | 4.0 s | 1.2 s |
| Museu Histórico Nacional | 150,394 | 13.7 s | 5.8 s | 1.0 s |

Single measurements. The search times are for narrow terms: on Museu Histórico
Nacional, searching "1000" took 9 to 12 s with counts and 1 s without. Our HTTP
client gives up after 10 seconds, so both the first page and searches must skip
counts on large collections. Size comes from the collection's
`total_items.publish`, or the sum across collections on "Todos". If it is
missing, request counts.

## Changes

### 1. Code generation, as its own commit

Regenerate the committed client with the installed Orval (8.55) before adding
anything. It was last generated with 8.22, so this produces about 1,200 changed
lines that should not be mixed with the feature. A trial run in a scratch copy
typechecked and passed `test:api`.

Then add to the generator inputs and regenerate:

- `scripts/tainacan-api-paths.json`: both paths, tagged `facets`
- `scripts/tainacan-schema-overrides.json`: `facet_value` and `facets` schemas
- `orval.config.ts`: the `facets` tag and the two schema names

Never edit `src/schemas/generated/` or `src/services/generated/` by hand.

### 2. Validation

- `src/schemas/tainacan.ts`: `GetFacetsResponseSchema`. Accept text or number for
  `value` and `label`, and number, numeric text, or `null` for `total_items`.
  Museums have already broken two stricter fields.
- `src/services/tainacanMutator.ts`: use that schema for `/facets/` addresses.

### 3. Filter logic (`src/utils/tainacanFilters.ts`)

- New family `"options"` for class names ending in `Checkbox`, `Selectbox`, or
  `Taginput`. Test for taxonomy first, since `TaxonomyCheckbox` also matches.
- Its value is `string[]`, already allowed by `FilterValueSchema`, so the URL
  format does not change.
- `buildFilterQueryParams` emits the `IN` clause shown above.
- `valueMatchesFamily` accepts non-empty string arrays for it.

### 4. Control (`src/components/OptionsFilterControl.tsx`)

- Wraps `Tokenizer` with a `searchSource` that calls the generated facets
  functions. `hasEntriesOnFocus` on, `maxMenuItems` 20, 300 ms debounce.
- Item `id` is the facet `value` as text. The count goes in `auxiliaryData` and
  is drawn by `renderItem`, not baked into `label`.
- Keep the `searchSource` object stable across renders and replace it only when
  the museum, collection, or filter changes. A replaced source reloads on focus.
- The source cancels the previous request when a new one starts. Cancelled
  requests are not failures.
- `Tokenizer` shows nothing for an empty first list and silently ignores a
  source that throws. The control must therefore record both outcomes itself and
  show them through `description` (no values) and `status` (failure).
- `MuseumFiltersPanel` renders it for the new family. It needs the selected
  collection id and the item total as new props.

### 5. Labels (`src/hooks/useActiveFacetLabels.ts`)

The URL stores values, not labels, and they can differ: Museu das Missões
stores `image/jpeg` and shows "Imagem/jpeg". For each active filter of the new
family, fetch the selected values with `getSelected=1`. Until that arrives, or
if it fails, show the raw value.

Both the tokens and `activeStateChips.ts` use this map, keyed by filter id and
then value. Chip ids keep the `facet:{filterId}:{value}` form. Values may contain
colons, which `parseFacetChipId` already handles by splitting at the first one.

## Known limits

- One museum (San Diego State University) has values with leading spaces.
  `" 2019"` reports 35 items but filtering by it returns 1. The cause looks like
  their server trimming the value. We send values as received.
- Some museums configured these filters on titles or registration numbers, so
  nearly every value has one item. Search makes them usable.

## Testing

Unit tests:

- Family detection for the three types, and that taxonomy types stay taxonomy
- `IN` clause for one and several values, alone and alongside a taxonomy filter
- Sanitizing: keep valid arrays, drop empty ones and wrong shapes
- Chips: label from the map, raw value as fallback, removing one of several
  values, values containing colons
- Facets schema: numeric value, `null` count, text count
- Counts are requested below the size threshold and skipped above it

Then `bun run check`, a facets step in `bun run test:api`, and a browser check:

| Museum | What to check |
| --- | --- |
| Museu das Bandeiras | A short list with counts |
| Museu Histórico Nacional | A very large list: loads within the limit, search works |
| Museu das Missões | Labels that differ from values, including after a page reload |
| UNIPAC/FUPAC | A filter with no values |
| Museu de Arte de Santa Catarina | A filter on "Todos" |

## Success criteria

- All Checkbox, Selectbox, and Taginput filters of reachable museums appear.
- Picking a value filters the items, and a reloaded or shared link restores the
  same filters with readable labels.
- Existing filters and links behave as before.

## Narrowing

Tainacan narrows each filter's values as other filters are applied. This design
does not: if someone has already filtered by one field, another field still
lists every value with collection-wide counts, and a combination can return no
items. Narrowing would make counts match what the visitor sees, but every filter
change would trigger slower requests (1.3 s against 0.2 s in one test at Museu
Villa Lobos).

Decided on 2026-12-21: ship without narrowing. If empty results prove annoying,
the request parameter it needs, `current_query`, is already supported.
