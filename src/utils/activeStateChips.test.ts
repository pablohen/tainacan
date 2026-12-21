import { describe, expect, it } from "vitest";
import type { TainacanFilter } from "@/types/tainacan";
import {
	buildActiveStateChips,
	parseFacetChipId,
	removeFacetFromFilters,
} from "@/utils/activeStateChips";

describe("value-list filter chips", () => {
	const def: TainacanFilter = {
		id: 10,
		name: "Situação",
		collection_id: 1,
		metadatum_id: "55",
		filter_type: "Tainacan\\Filter_Types\\Checkbox",
	};
	const filters = { "10": ["image/jpeg", "Projeto: Catalogação"] };
	const chips = buildActiveStateChips({
		search: "",
		collectionId: null,
		collections: [],
		filters,
		filterDefs: [def],
		sort: null,
		facetLabels: { "10": { "image/jpeg": "Imagem/jpeg" } },
	});

	it("shows one chip per value, falling back to the raw value", () => {
		expect(chips.map((chip) => chip.label)).toEqual([
			"Situação: Imagem/jpeg",
			"Situação: Projeto: Catalogação",
		]);
	});

	it("removes only the chosen value, even when it contains a colon", () => {
		const facet = parseFacetChipId(chips[1]?.id ?? "");
		expect(facet).toEqual({ filterId: "10", termId: "Projeto: Catalogação" });
		expect(removeFacetFromFilters(filters, "10", facet?.termId)).toEqual({
			"10": ["image/jpeg"],
		});
	});
});
