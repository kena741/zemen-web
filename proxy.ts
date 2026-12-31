import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function requestLogsEnabled(): boolean {
	const value = (process.env.ENABLE_REQUEST_LOGS ?? "").trim().toLowerCase();
	return value === "1" || value === "true" || value === "yes";
}

/** IndexNow key from the runtime env (same rule as lib/indexnow.ts). */
function indexNowKey(): string | null {
	const key = process.env.INDEXNOW_KEY?.trim();
	return key && /^[a-zA-Z0-9-]{8,128}$/.test(key) ? key : null;
}

export function proxy(request: NextRequest) {
	if (requestLogsEnabled()) {
		console.log(
			`${request.method} ${request.nextUrl.pathname}${request.nextUrl.search}`,
		);
	}
	// IndexNow ownership file at the site root: /<INDEXNOW_KEY>.txt holds the key.
	const key = indexNowKey();
	if (key && request.nextUrl.pathname === `/${key}.txt`) {
		return new NextResponse(key, {
			headers: {
				"Content-Type": "text/plain; charset=utf-8",
				"Cache-Control": "public, max-age=3600",
			},
		});
	}
	return NextResponse.next();
}

export const config = {
	// ponytail: skip /api so proxy body buffering (10MB limit) never truncates uploads
	matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
