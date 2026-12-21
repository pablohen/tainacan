import { describe, expect, it } from "vitest";
import type { TainacanCollection } from "@/types/tainacan";
import {
	buildFacetParams,
	buildSelectedFacetParams,
	getPublishedItemCount,
	shouldCountFacetItems,
	toFacetOptions,
} from "@/utils/facetOptions";

describe("toFacetOptions", () => {
	it("normalizes values and drops empty ones", () => {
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
	});
});

describe("facet params", () => {
	it("requests the first page with counts by default", () => {
		expect(buildFacetParams({ search: "", withCounts: true })).toEqual({
			offset: 0,
			number: 20,
		});
	});

	it("trims the search and can leave out counts", () => {
		expect(buildFacetParams({ search: " vaso ", withCounts: false })).toEqual({
			offset: 0,
			number: 20,
			search: "vaso",
			count_items: 0,
		});
	});

	it("asks for the labels of selected values", () => {
		expect(buildSelectedFacetParams(5, ["a:b", "c"])).toEqual({
			offset: 0,
			number: 2,
			count_items: 0,
			getSelected: 1,
			current_query: {
				metaquery: [{ key: 5, value: ["a:b", "c"], compare: "IN" }],
			},
		});
	});
});

describe("collection size", () => {
	const collections = [
		{ id: 1, name: "A", slug: "a", total_items: { publish: 100 } },
		{ id: 2, name: "B", slug: "b", total_items: { publish: "50" } },
		{ id: 3, name: "C", slug: "c", total_items: 7 },
		{ id: 4, name: "D", slug: "d" },
	] as TainacanCollection[];

	it("reads every shape museums return", () => {
		expect(getPublishedItemCount(collections, 1)).toBe(100);
		expect(getPublishedItemCount(collections, 2)).toBe(50);
		expect(getPublishedItemCount(collections, 3)).toBe(7);
		expect(getPublishedItemCount(collections, 4)).toBeNull();
	});

	it("sums the known sizes when no collection is selected", () => {
		expect(getPublishedItemCount(collections, null)).toBe(157);
		expect(getPublishedItemCount([], null)).toBeNull();
	});

	it("skips counts only above the limit", () => {
		expect(shouldCountFacetItems(null)).toBe(true);
		expect(shouldCountFacetItems(10_000)).toBe(true);
		expect(shouldCountFacetItems(10_001)).toBe(false);
	});
});
