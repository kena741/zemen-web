import { Fraunces } from "next/font/google";

/** Display serif for marketing titles (/home, /blog). Body stays Plus Jakarta. */
export const marketingDisplay = Fraunces({
	subsets: ["latin", "latin-ext"],
	variable: "--font-marketing-display",
	display: "swap",
});
