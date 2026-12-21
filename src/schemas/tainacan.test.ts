import { describe, expect, it } from "vitest";
import {
	GetCollectionsResponseSchema,
	GetFacetsResponseSchema,
	GetItemsResponseSchema,
} from "@/schemas/tainacan";

describe("GetCollectionsResponseSchema", () => {
	const collection = { id: 1, name: "Acervo", slug: "acervo" };

	// Museums return this field as either type, sometimes within one response.
	it("accepts default_per_page as a number or a numeric string", () => {
		const response = [
			{ ...collection, default_per_page: 12 },
			{ ...collection, id: 2, default_per_page: "12" },
		];

		expect(GetCollectionsResponseSchema.safeParse(response).success).toBe(true);
	});
});

describe("GetItemsResponseSchema", () => {
	const item = {
		id: 1,
		title: "Vaso",
		description: "",
		document_as_html: "",
		metadata: {},
	};

	// Tainacan returns false when it cannot determine the document's MIME type.
	it("accepts document_mimetype as a string or false", () => {
		const response = {
			items: [
				{ ...item, document_mimetype: "image/jpeg" },
				{ ...item, id: 2, document_mimetype: false },
			],
		};

		expect(GetItemsResponseSchema.safeParse(response).success).toBe(true);
	});
});

describe("GetFacetsResponseSchema", () => {
	it("accepts the facet value types museums return", () => {
		const values = [
			{ value: "Localizado", label: "Localizado", total_items: 470 },
			{ value: 1945, label: 1945, total_items: "17" },
			{ value: "001", label: "001", total_items: null },
			{ value: null, label: null },
		];

		expect(
			GetFacetsResponseSchema.safeParse({ values, last_term: "" }).success,
		).toBe(true);
	});
});
