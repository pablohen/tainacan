import type { GetFacetsResponse, TainacanCollection } from "@/types/tainacan";

export type FacetOption = {
	value: string;
	label: string;
	count: number | null;
};

/** filterId → value → label */
export type FacetLabelMap = Record<string, Record<string, string>>;

export const FACET_PAGE_SIZE = 20;

/** Counting every value of a larger collection can outlast the API timeout. */
export const FACET_COUNT_ITEM_LIMIT = 10_000;

function toCount(raw: unknown): number | null {
	if (typeof raw !== "number" && typeof raw !== "string") return null;
	if (raw === "") return null;
	const count = Number(raw);
	return Number.isFinite(count) ? count : null;
}

export function toFacetOptions(response: GetFacetsResponse): FacetOption[] {
	return response.values.flatMap(({ value, label, total_items }) => {
		if (value === null || value === undefined || value === "") return [];
		const text = String(value);
		return [
			{
				value: text,
				label: String(label ?? "") || text,
				count: toCount(total_items),
			},
		];
	});
}

export function buildFacetParams({
	search,
	withCounts,
}: {
	search: string;
	withCounts: boolean;
}): Record<string, unknown> {
	const term = search.trim();
	return {
		offset: 0,
		number: FACET_PAGE_SIZE,
		...(term ? { search: term } : {}),
		...(withCounts ? {} : { count_items: 0 }),
	};
}

/** Params that return the given values, used to recover their labels. */
export function buildSelectedFacetParams(
	metadatumId: number,
	values: string[],
): Record<string, unknown> {
	return {
		offset: 0,
		number: values.length,
		count_items: 0,
		getSelected: 1,
		current_query: {
			metaquery: [{ key: metadatumId, value: values, compare: "IN" }],
		},
	};
}

function publishedItems(collection: TainacanCollection): number | null {
	const total = collection.total_items;
	if (total && typeof total === "object") {
		return toCount((total as Record<string, unknown>).publish);
	}
	return toCount(total);
}

/** Published items in the collection, or in all of them when none is selected. */
export function getPublishedItemCount(
	collections: TainacanCollection[],
	collectionId: number | null,
): number | null {
	const known = collections
		.filter((c) => collectionId === null || c.id === collectionId)
		.map(publishedItems)
		.filter((count) => count !== null);
	return known.length > 0 ? known.reduce((sum, n) => sum + n, 0) : null;
}

export function shouldCountFacetItems(itemCount: number | null): boolean {
	return itemCount === null || itemCount <= FACET_COUNT_ITEM_LIMIT;
}
