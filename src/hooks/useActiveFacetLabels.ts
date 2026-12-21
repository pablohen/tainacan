"use client";

import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchFacetOptions } from "@/services/facets";
import type { TainacanFilter } from "@/types/tainacan";
import {
	buildSelectedFacetParams,
	type FacetLabelMap,
} from "@/utils/facetOptions";
import {
	type FiltersState,
	getFilterFamily,
	getMetadatumId,
} from "@/utils/tainacanFilters";

/** Also written by `OptionsFilterControl` when an item is picked. */
export function facetLabelQueryKey(
	museumId: string,
	metadatumId: number,
	value: string,
) {
	return ["facet-label", museumId, metadatumId, value] as const;
}

type SelectedValue = { filterId: string; metadatumId: number; value: string };

function selectedValues(
	filters: FiltersState | null,
	filterDefs: TainacanFilter[],
): SelectedValue[] {
	if (!filters) return [];
	const byId = new Map(filterDefs.map((f) => [String(f.id), f]));
	return Object.entries(filters).flatMap(([filterId, value]) => {
		const def = byId.get(filterId);
		if (!def || getFilterFamily(def.filter_type) !== "options") return [];
		const metadatumId = getMetadatumId(def);
		if (metadatumId === null || !Array.isArray(value)) return [];
		return value.map((v) => ({ filterId, metadatumId, value: v }));
	});
}

/** Labels for values restored from the URL. Unknown ones are left out. */
export function useActiveFacetLabels(
	museumId: string,
	collectionId: number | null,
	filterDefs: TainacanFilter[],
	filters: FiltersState | null,
): FacetLabelMap {
	const selected = useMemo(
		() => selectedValues(filters, filterDefs),
		[filters, filterDefs],
	);

	const results = useQueries({
		queries: selected.map(({ metadatumId, value }) => ({
			queryKey: facetLabelQueryKey(museumId, metadatumId, value),
			queryFn: async ({ signal }: { signal: AbortSignal }): Promise<string> => {
				const options = await fetchFacetOptions(
					{ museumId, collectionId, metadatumId },
					buildSelectedFacetParams(metadatumId, [value]),
					signal,
				);
				return options.find((o) => o.value === value)?.label ?? value;
			},
			staleTime: Number.POSITIVE_INFINITY,
		})),
	});

	return useMemo(() => {
		const map: FacetLabelMap = {};
		selected.forEach(({ filterId, value }, index) => {
			const label = results[index]?.data;
			if (label === undefined) return;
			map[filterId] = { ...map[filterId], [value]: label };
		});
		return map;
	}, [selected, results]);
}
