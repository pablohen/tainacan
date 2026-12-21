import type {
	SearchableItem,
	SearchSource,
} from "@astryxdesign/core/Typeahead";
import { buildFacetParams, type FacetOption } from "@/utils/facetOptions";

/** `id` is the facet value sent to the API. */
export type FacetItem = SearchableItem<{ count: number | null }>;

export type FacetSourceStatus = "ready" | "empty" | "error";

function toItem({ value, label, count }: FacetOption): FacetItem {
	return { id: value, label, auxiliaryData: { count } };
}

/**
 * Searches a filter's values on the museum's server. Never rejects: the
 * typeahead ignores failures, so they are reported through `onStatus`.
 */
export function createFacetSearchSource({
	fetchOptions,
	countOnFirstPage,
	onStatus,
}: {
	fetchOptions: (
		params: Record<string, unknown>,
		signal: AbortSignal,
	) => Promise<FacetOption[]>;
	countOnFirstPage: boolean;
	onStatus: (status: FacetSourceStatus) => void;
}): SearchSource<FacetItem> {
	let controller: AbortController | null = null;
	let firstList: FacetItem[] | null = null;

	const cancel = () => {
		controller?.abort();
		controller = null;
	};

	const load = async (
		params: Record<string, unknown>,
	): Promise<FacetItem[] | null> => {
		cancel();
		const current = new AbortController();
		controller = current;
		try {
			const options = await fetchOptions(params, current.signal);
			return current.signal.aborted ? null : options.map(toItem);
		} catch {
			// The API client wraps every failure, so ask the signal, not the error.
			if (!current.signal.aborted) onStatus("error");
			return null;
		}
	};

	return {
		cancel,
		async search(query) {
			const items = await load(
				buildFacetParams({ search: query, withCounts: true }),
			);
			if (items) onStatus("ready");
			return items ?? [];
		},
		async bootstrap() {
			if (firstList) {
				cancel();
			} else {
				firstList = await load(
					buildFacetParams({ search: "", withCounts: countOnFirstPage }),
				);
			}
			if (firstList) onStatus(firstList.length > 0 ? "ready" : "empty");
			return firstList ?? [];
		},
	};
}
