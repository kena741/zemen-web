import type { Metadata, Viewport } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";

import { Clarity } from "@/components/analytics/clarity";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { OrganizationJsonLd } from "@/components/marketing/json-ld";
import { AppProviders } from "@/components/providers/app-providers";
import { ReduxProvider } from "@/store/ReduxProvider";
import { BRAND_NAME } from "@/lib/brand";
import {
	buildOpenGraph,
	buildTwitter,
	getMetadataBaseUrl,
	getSiteVerification,
	SEO_DESCRIPTION,
	SEO_GEO_META,
	SEO_KEYWORDS,
	SEO_OG_DESCRIPTION,
	SEO_TITLE_DEFAULT,
	SEO_TWITTER_DESCRIPTION,
} from "@/lib/seo";

import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
	variable: "--font-sans-app",
	subsets: ["latin"],
	display: "swap",
});

const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	// Draw under the notch/home indicator; layouts pad with env(safe-area-inset-*).
	viewportFit: "cover",
	// Android Chrome: the keyboard shrinks the layout, so fixed bottom bars sit above it.
	interactiveWidget: "resizes-content",
	themeColor: "#ffffff",
	colorScheme: "light",
};

export const metadata: Metadata = {
	metadataBase: getMetadataBaseUrl(),
	title: {
		default: SEO_TITLE_DEFAULT,
		template: "%s | Zemen Service",
	},
	description: SEO_DESCRIPTION,
	keywords: [...SEO_KEYWORDS],
	applicationName: BRAND_NAME,
	authors: [{ name: BRAND_NAME }],
	creator: BRAND_NAME,
	publisher: BRAND_NAME,
	category: "home services",
	// No default canonical: pages set their own, so a 404 or app page never
	// claims to be the home page.
	other: SEO_GEO_META,
	verification: getSiteVerification(),
	openGraph: buildOpenGraph({
		title: SEO_TITLE_DEFAULT,
		description: SEO_OG_DESCRIPTION,
		path: "/home",
	}),
	twitter: buildTwitter({
		title: SEO_TITLE_DEFAULT,
		description: SEO_TWITTER_DESCRIPTION,
	}),
	// Icons come from app/favicon.ico, app/icon.png and app/apple-icon.png
	// (file-based metadata overrides an `icons` field here).
	appleWebApp: {
		capable: true,
		title: BRAND_NAME,
		statusBarStyle: "default",
	},
	robots: {
		index: true,
		follow: true,
		googleBot: {
			index: true,
			follow: true,
			"max-image-preview": "large",
			"max-snippet": -1,
			"max-video-preview": -1,
		},
	},
};

export default function RootLayout({ children }: LayoutProps<"/">) {
	return (
		<html
			lang="en"
			className={`${plusJakarta.variable} ${geistMono.variable}`}
			suppressHydrationWarning
		>
			<body className="min-h-svh bg-background font-sans text-foreground antialiased">
				<Script
					id="zemen-force-light-theme"
					strategy="beforeInteractive"
				>{`document.documentElement.classList.remove('dark');try{localStorage.setItem('zemen.theme','light')}catch(e){}`}</Script>
				<OrganizationJsonLd />
				<GoogleAnalytics />
				<Clarity />
				<ReduxProvider>
					<AppProviders>{children}</AppProviders>
				</ReduxProvider>
			</body>
		</html>
	);
}