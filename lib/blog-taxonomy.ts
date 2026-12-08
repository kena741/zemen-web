/**
 * Blog posts have no category or language columns. Both are derived from the
 * post's own title and excerpt so the blog can filter without new CMS fields.
 */

export type BlogCategory =
	| "Cleaning"
	| "Housekeeping"
	| "Childcare"
	| "Cooking"
	| "Home Repairs"
	| "Company News";

export type BlogLanguage = "en" | "am";

/** Display order of the filter chips. */
export const BLOG_CATEGORIES: BlogCategory[] = [
	"Cleaning",
	"Housekeeping",
	"Childcare",
	"Cooking",
	"Home Repairs",
	"Company News",
];

/** Lower-case keywords (English and Amharic) per category, most specific first. */
const KEYWORDS: [BlogCategory, string[]][] = [
	["Childcare", ["nanny", "nannies", "babysit", "childcare", "child care", "ሞግዚት", "ሕፃን", "ህፃን", "ልጅ"]],
	["Housekeeping", ["maid", "housekeep", "domestic help", "household help", "የቤት ሰራተኛ", "የቤት ሠራተኛ"]],
	["Cooking", ["cook", "chef", "catering", "recipe", "ምግብ", "ሼፍ"]],
	["Cleaning", ["clean", "sofa", "carpet", "laundry", "ጽዳት", "ፅዳት"]],
	[
		"Home Repairs",
		["plumb", "electric", "repair", "maintenance", "ac ", "air condition", "cctv", "paint", "carpent", "ጥገና"],
	],
	["Company News", ["zemen service news", "announc", "launch", "partnership", "ዜና"]],
];

const ETHIOPIC = /[ሀ-፿]/;

export function blogLanguage(post: { title: string; excerpt?: string | null }): BlogLanguage {
	return ETHIOPIC.test(post.title) ? "am" : "en";
}

/** The title decides first; the excerpt only breaks ties when the title has no match. */
export function blogCategory(post: { title: string; excerpt?: string | null }): BlogCategory | null {
	for (const text of [post.title, post.excerpt ?? ""]) {
		const hay = ` ${text.toLowerCase()} `;
		for (const [category, words] of KEYWORDS) {
			if (words.some((w) => hay.includes(w))) return category;
		}
	}
	return null;
}

/** The booking action that fits an article's topic. */
export function blogBookingAction(category: BlogCategory | null): { label: string; href: string } {
	switch (category) {
		case "Cleaning":
			return { label: "Book a cleaner", href: "/services/domestic-help/cleaning-service" };
		case "Housekeeping":
			return { label: "Find a housemaid", href: "/services/domestic-help/housemaid" };
		case "Childcare":
			return { label: "Find a nanny", href: "/services/domestic-help/babysitting" };
		case "Cooking":
			return { label: "Book a cook", href: "/services/domestic-help/cooking-service" };
		case "Home Repairs":
			return { label: "Book a repair", href: "/services/maintenance" };
		default:
			return { label: "Browse services", href: "/services" };
	}
}
