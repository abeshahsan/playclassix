"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

// By default TanStack Query holds requests back while the browser says it is offline, without a word to the
// player. Sending them anyway makes them fail at once, so the page can show a message.
// "always" also turns off refetching when the connection returns, so that is switched back on.
const defaultOptions = {
	queries: { networkMode: "always", refetchOnReconnect: true },
	mutations: { networkMode: "always" },
} as const;

export function ReactQueryClientProvider({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	const [queryClient] = useState(() => new QueryClient({ defaultOptions }));
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
