import { describe, expect, it } from "vitest";
import { GetCollectionsResponseSchema } from "@/schemas/tainacan";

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
