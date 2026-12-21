"use client";

import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Tokenizer, type TokenizerHandle } from "@astryxdesign/core/Tokenizer";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { facetLabelQueryKey } from "@/hooks/useActiveFacetLabels";
import { fetchFacetOptions } from "@/services/facets";
import type { TainacanFilter } from "@/types/tainacan";
import { FACET_PAGE_SIZE, shouldCountFacetItems } from "@/utils/facetOptions";
import {
	createFacetSearchSource,
	type FacetItem,
	type FacetSourceStatus,
} from "@/utils/facetSearchSource";
import { getMetadatumId } from "@/utils/tainacanFilters";

const LOAD_ERROR = "Não foi possível carregar os valores";

type OptionsFilterControlProps = {
	museumId: string;
	collectionId: number | null;
	filter: TainacanFilter;
	/** Items in scope, when known. Large scopes skip counts. */
	itemCount: number | null;
	value: string[];
	labels: Record<string, string>;
	onChange: (next: string[]) => void;
};

function FacetOptionRow({ item }: { item: FacetItem }) {
	const count = item.auxiliaryData?.count ?? null;
	return (
		<HStack gap={2}>
			<Text type="body" as="span">
				{item.label}
			</Text>
			{count === null ? null : (
				<Text type="supporting" as="span">
					({count.toLocaleString("pt-BR")})
				</Text>
			)}
		</HStack>
	);
}

export function OptionsFilterControl(props: OptionsFilterControlProps) {
	const metadatumId = getMetadatumId(props.filter);
	if (metadatumId === null) return null;
	return <FacetTokenizer {...props} metadatumId={metadatumId} />;
}

function FacetTokenizer({
	museumId,
	collectionId,
	filter,
	itemCount,
	value,
	labels,
	onChange,
	metadatumId,
}: OptionsFilterControlProps & { metadatumId: number }) {
	const queryClient = useQueryClient();
	const [status, setStatus] = useState<FacetSourceStatus>("ready");
	const withCounts = shouldCountFacetItems(itemCount);
	const tokenizer = useRef<TokenizerHandle>(null);
	const typedText = useRef("");

	// A new source reloads on focus, so it must only change with its inputs.
	const searchSource = useMemo(
		() =>
			createFacetSearchSource({
				fetchOptions: (params, signal) =>
					fetchFacetOptions(
						{ museumId, collectionId, metadatumId },
						params,
						signal,
					),
				withCounts,
				onStatus: setStatus,
			}),
		[museumId, collectionId, metadatumId, withCounts],
	);

	const selected: FacetItem[] = value.map((id) => ({
		id,
		label: labels[id] ?? id,
	}));

	return (
		<Tokenizer
			handleRef={tokenizer}
			label={filter.name}
			placeholder="Buscar valores..."
			size="sm"
			// The phone sheet would drop the counts and the error message.
			presentation="popover"
			hasEntriesOnFocus
			hasClear
			maxMenuItems={FACET_PAGE_SIZE}
			debounceMs={300}
			emptySearchText={
				status === "error" ? LOAD_ERROR : "Nenhum valor encontrado"
			}
			description={status === "empty" ? "Nenhum valor disponível" : undefined}
			status={
				status === "error" ? { type: "error", message: LOAD_ERROR } : undefined
			}
			searchSource={searchSource}
			onChangeQuery={(text) => {
				typedText.current = text;
			}}
			onFocus={() => {
				// On focus the typeahead only reloads an empty field by itself.
				if (status === "error" && typedText.current) tokenizer.current?.open();
			}}
			value={selected}
			renderItem={(item) => <FacetOptionRow item={item} />}
			onChange={(items) => {
				for (const item of items) {
					if (value.includes(item.id)) continue;
					queryClient.setQueryData(
						facetLabelQueryKey(museumId, metadatumId, item.id),
						item.label,
					);
				}
				onChange(items.map((item) => item.id));
			}}
		/>
	);
}
