import {
	listCollectionFacets,
	listFacets,
} from "@/services/generated/facets/facets";
import { tainacanRequestInit } from "@/services/tainacanRequest";
import type { GetFacetsResponse } from "@/types/tainacan";
import { type FacetOption, toFacetOptions } from "@/utils/facetOptions";

export type FacetTarget = {
	museumId: string;
	/** `null` reads values across the whole museum. */
	collectionId: number | null;
	metadatumId: number;
};

export async function fetchFacetOptions(
	{ museumId, collectionId, metadatumId }: FacetTarget,
	params: Record<string, unknown>,
	signal?: AbortSignal,
): Promise<FacetOption[]> {
	const request = { ...tainacanRequestInit(museumId), params, signal };
	const response =
		collectionId === null
			? await listFacets(metadatumId, request)
			: await listCollectionFacets(collectionId, metadatumId, request);
	return toFacetOptions(response.data as GetFacetsResponse);
}
