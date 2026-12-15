"use client";

import type { ComponentProps } from "react";

import { ListingCard } from "@/components/marketing/listing-card";
import { enableGuestBrowse } from "@/lib/guest";
import { useAuth } from "@/store/useAuth";

/** Listing card that opens the service as a guest; an account is only asked for at booking. */
export function GuestListingCard({
	service,
	...props
}: Omit<ComponentProps<typeof ListingCard>, "href" | "onOpen">) {
	const { setMode } = useAuth();
	return (
		<ListingCard
			{...props}
			service={service}
			href={`/service/services/${service.id}`}
			onOpen={() => {
				enableGuestBrowse();
				setMode("service");
			}}
		/>
	);
}
