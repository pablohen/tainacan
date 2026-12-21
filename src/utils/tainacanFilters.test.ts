import { describe, expect, it } from "vitest";
import type { TainacanFilter } from "@/types/tainacan";
import {
	buildFilterQueryParams,
	countActiveFilters,
	getFilterFamily,
	isEmptyFilterValue,
	sanitizeFiltersState,
} from "@/utils/tainacanFilters";

describe("tainacanFilters", () => {
	it("classifies taxonomy filters", () => {
		expect(getFilterFamily("TaxonomyCheckbox")).toBe("taxonomy");
	});

	it("counts active filters", () => {
		expect(
			countActiveFilters({
				"1": ["term-a"],
				"2": "",
			}),
		).toBe(1);
	});

	it("detects empty filter values", () => {
		expect(isEmptyFilterValue([])).toBe(true);
		expect(isEmptyFilterValue(["a"])).toBe(false);
		expect(isEmptyFilterValue({ min: "", max: "" })).toBe(true);
	});
});

describe("getFilterFamily with API class names", () => {
	it.each([
		["Checkbox", "options"],
		["Selectbox", "options"],
		["Taginput", "options"],
		["TaxonomyCheckbox", "taxonomy"],
		["TaxonomySelectbox", "taxonomy"],
		["TaxonomyTaginput", "taxonomy"],
		["Autocomplete", "text"],
		["Numeric_Interval", "interval"],
		["Date_Interval", "interval"],
		["Numeric", "unsupported"],
		["Date", "unsupported"],
	])("classifies %s as %s", (name, family) => {
		expect(getFilterFamily(`Tainacan\\Filter_Types\\${name}`)).toBe(family);
	});
});

describe("value-list filters", () => {
	const def: TainacanFilter = {
		id: 10,
		name: "Situação",
		collection_id: 1,
		metadatum_id: "55",
		filter_type: "Tainacan\\Filter_Types\\Checkbox",
	};
	const taxonomyDef: TainacanFilter = {
		id: 11,
		name: "Técnica",
		collection_id: 1,
		metadatum_id: "56",
		filter_type: "Tainacan\\Filter_Types\\TaxonomyCheckbox",
		metadatum: {
			metadata_type_object: {
				options: { taxonomy_id: 3, taxonomy: "tnc_tax_3" },
			},
		},
	};

	it("matches any of the selected values", () => {
		expect(
			buildFilterQueryParams({ "10": ["Localizado", "Extraviado"] }, [def]),
		).toEqual({
			metaquery: [
				{ key: 55, value: ["Localizado", "Extraviado"], compare: "IN" },
			],
		});
	});

	it("combines with a taxonomy filter", () => {
		expect(
			buildFilterQueryParams({ "10": ["Localizado"], "11": ["7"] }, [
				def,
				taxonomyDef,
			]),
		).toEqual({
			metaquery: [{ key: 55, value: ["Localizado"], compare: "IN" }],
			taxquery: [{ taxonomy: "tnc_tax_3", terms: [7], compare: "IN" }],
		});
	});

	it("keeps valid selections and drops other shapes", () => {
		const valid = { "10": ["Localizado"] };
		expect(sanitizeFiltersState(valid, [def])).toEqual(valid);
		expect(sanitizeFiltersState({ "10": [] }, [def])).toBeNull();
		expect(sanitizeFiltersState({ "10": "Localizado" }, [def])).toBeNull();
		expect(sanitizeFiltersState({ "10": { min: "1" } }, [def])).toBeNull();
	});
});
