import { describe, expect, it, vi } from "vitest";
import type { FacetOption } from "@/utils/facetOptions";
import { createFacetSearchSource } from "@/utils/facetSearchSource";

type FetchOptions = (
	params: Record<string, unknown>,
	signal: AbortSignal,
) => Promise<FacetOption[]>;

const option: FacetOption = { value: "a", label: "A", count: 2 };

function setup(withCounts = true) {
	const fetchOptions = vi.fn<FetchOptions>().mockResolvedValue([option]);
	const onStatus = vi.fn();
	const source = createFacetSearchSource({
		fetchOptions,
		withCounts,
		onStatus,
	});
	return { fetchOptions, onStatus, source };
}

describe("createFacetSearchSource", () => {
	it("maps the first list to items", async () => {
		const { source, onStatus } = setup();
		expect(await source.bootstrap()).toEqual([
			{ id: "a", label: "A", auxiliaryData: { count: 2 } },
		]);
		expect(onStatus).toHaveBeenLastCalledWith("ready");
	});

	it("leaves counts out of searches too in large collections", async () => {
		const { source, fetchOptions } = setup(false);
		await source.bootstrap();
		expect(fetchOptions.mock.lastCall?.[0]).toMatchObject({ count_items: 0 });
		await source.search("vaso");
		expect(fetchOptions.mock.lastCall?.[0]).toEqual({
			offset: 0,
			number: 20,
			search: "vaso",
			count_items: 0,
		});
	});

	it("reports an empty first list, but not an empty search", async () => {
		const { source, fetchOptions, onStatus } = setup();
		fetchOptions.mockResolvedValue([]);
		expect(await source.search("zzz")).toEqual([]);
		expect(onStatus).toHaveBeenLastCalledWith("ready");
		expect(await source.bootstrap()).toEqual([]);
		expect(onStatus).toHaveBeenLastCalledWith("empty");
	});

	it("reports a failure and recovers on the next attempt", async () => {
		const { source, fetchOptions, onStatus } = setup();
		fetchOptions.mockRejectedValueOnce(new Error("network"));
		expect(await source.bootstrap()).toEqual([]);
		expect(onStatus).toHaveBeenLastCalledWith("error");
		expect(await source.bootstrap()).toHaveLength(1);
		expect(onStatus).toHaveBeenLastCalledWith("ready");
	});

	it("fetches a successful first list once", async () => {
		const { source, fetchOptions } = setup();
		await source.bootstrap();
		await source.bootstrap();
		expect(fetchOptions).toHaveBeenCalledTimes(1);
	});

	it("rejects a cancelled search without reporting an error", async () => {
		const { source, fetchOptions, onStatus } = setup();
		fetchOptions.mockImplementationOnce(
			(_params, signal) =>
				new Promise((_resolve, reject) => {
					signal.addEventListener("abort", () => reject(new Error("wrapped")));
				}),
		);
		const first = source.search("a");
		const second = source.search("ab");
		expect(fetchOptions.mock.calls[0]?.[1].aborted).toBe(true);
		await expect(first).rejects.toThrow();
		expect(await second).toHaveLength(1);
		expect(onStatus).not.toHaveBeenCalledWith("error");
	});

	it("rejects when a cancelled search still gets an answer", async () => {
		const { source, onStatus } = setup();
		const search = source.search("a");
		source.cancel?.();
		await expect(search).rejects.toThrow();
		expect(onStatus).not.toHaveBeenCalled();
	});
});
