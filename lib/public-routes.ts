/**
 * Public marketing routes that render straight away. Any route missing here is
 * served to crawlers as only a loading spinner, so every page in the sitemap
 * must be covered (tests/unit/public-routes.test.ts checks this).
 */
const PUBLIC_SEO = [
	"/home",
	"/about",
	"/services",
	"/locations",
	"/legal",
	"/blog",
	"/videos",
	"/become-a-provider",
	"/compare",
	"/tools",
	"/am",
	"/research",
	"/trust",
	"/contact",
	"/delete-account",
];

export function isPublicSeoPath(pathname: string | null): boolean {
	if (!pathname) return false;
	return PUBLIC_SEO.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
