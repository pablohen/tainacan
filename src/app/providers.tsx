"use client";

import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { LinkProvider } from "@astryxdesign/core/Link";
import ptBR from "@astryxdesign/core/locales/pt-BR.generated.js";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Link from "next/link";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { type ReactNode, useState } from "react";
import { ReactQueryDevtools } from "@/components/ReactQueryDevtools";
import { FavoritesProvider } from "@/contexts/FavoritesContext";

/** Astryx's own strings. Defined once so that the context value stays stable. */
const ASTRYX_MESSAGES = { "pt-BR": ptBR };

export function Providers({ children }: { children: ReactNode }) {
	const [queryClient] = useState(
		() =>
			new QueryClient({
				defaultOptions: {
					queries: {
						staleTime: 60 * 1000,
						refetchOnWindowFocus: false,
						retry: 1,
					},
				},
			}),
	);

	return (
		<InternationalizationProvider locale="pt-BR" messages={ASTRYX_MESSAGES}>
			<Theme theme={neutralTheme} mode="light">
				<LinkProvider component={Link}>
					<QueryClientProvider client={queryClient}>
						<NuqsAdapter>
							<FavoritesProvider>
								{children}
								<ReactQueryDevtools />
							</FavoritesProvider>
						</NuqsAdapter>
					</QueryClientProvider>
				</LinkProvider>
			</Theme>
		</InternationalizationProvider>
	);
}
