import type { Metadata } from "next";

import { RootCustomerHome } from "@/components/service/root-customer-home";

// `/` is the customer app (or a client redirect to /home). Its server HTML is
// only a loading state, so point search engines at the marketing home page.
export const metadata: Metadata = {
	alternates: { canonical: "/home" },
};

export default function RootPage() {
	return <RootCustomerHome />;
}
