import type { MetadataRoute } from "next";

import { BRAND_NAME } from "@/lib/brand";

// Installable app shell. No service worker here on purpose: auth, payment
// callbacks and Supabase calls must always hit the network.
export default function manifest(): MetadataRoute.Manifest {
	return {
		id: "/",
		name: BRAND_NAME,
		short_name: "Zemen",
		description: "Book trusted home services in Addis Ababa.",
		start_url: "/",
		scope: "/",
		display: "standalone",
		background_color: "#ffffff",
		theme_color: "#174309",
		categories: ["lifestyle", "business"],
		icons: [
			{
				src: "/icons/icon-192.png",
				sizes: "192x192",
				type: "image/png",
				purpose: "any",
			},
			{
				src: "/icons/icon-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "any",
			},
			{
				src: "/icons/icon-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "maskable",
			},
		],
		shortcuts: [
			{ name: "My bookings", url: "/service/bookings" },
			{ name: "Provider dashboard", url: "/provider" },
		],
	};
}
