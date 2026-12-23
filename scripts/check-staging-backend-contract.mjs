#!/usr/bin/env node

import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const STAGING_OPENAPI_URL =
	process.env.STAGING_OPENAPI_URL ||
	"https://staging.api.zemenservice.com/openapi.json";
const SCAN_ROOTS = ["app", "components", "lib", "services"];
const EXTENSIONS = new Set([".ts", ".tsx"]);

function sourceFiles(dir) {
	const files = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) files.push(...sourceFiles(path));
		else if (EXTENSIONS.has(entry.name.slice(entry.name.lastIndexOf(".")))) {
			files.push(path);
		}
	}
	return files;
}

function matchesLivePath(callPath, livePath) {
	const callSegments = callPath.split("/");
	const liveSegments = livePath.split("/");
	if (callSegments.length !== liveSegments.length) return false;

	return callSegments.every((segment, index) => {
		const live = liveSegments[index];
		if (segment.includes("${")) return true;
		if (live.startsWith("{") && live.endsWith("}")) return true;
		return segment === live;
	});
}

function literalApiCalls(source) {
	const calls = [];
	const apiFetchPattern =
		/apiFetch(?:<[\s\S]*?>)?\s*\(\s*([`'"])([^`'"]+)\1/g;
	for (const match of source.matchAll(apiFetchPattern)) {
		if (match[2].startsWith("/")) calls.push(match[2]);
	}

	const directPattern =
		/fetch\(\s*`\$\{base\}\/api\/v1([^`]+)`/g;
	for (const match of source.matchAll(directPattern)) {
		calls.push(match[1]);
	}

	return calls;
}

const response = await fetch(STAGING_OPENAPI_URL);
if (!response.ok) {
	throw new Error(`Failed to fetch ${STAGING_OPENAPI_URL}: ${response.status}`);
}
const openapi = await response.json();
const livePaths = new Set(Object.keys(openapi.paths ?? {}));
const calls = [];
for (const root of SCAN_ROOTS) {
	for (const file of sourceFiles(resolve(root))) {
		const source = readFileSync(file, "utf8");
		for (const call of literalApiCalls(source)) {
			if (call.includes("${path")) continue;
			const fullPath = call.startsWith("/api/v1") ? call : `/api/v1${call}`;
			calls.push({ file, path: fullPath });
		}
	}
}

const missing = [];
for (const call of calls) {
	if (![...livePaths].some((livePath) => matchesLivePath(call.path, livePath))) {
		missing.push(call);
	}
}

if (missing.length) {
	console.error("Staging backend contract FAILED:");
	for (const item of missing) {
		console.error(` - ${item.path} (${item.file})`);
	}
	process.exit(1);
}

console.log(
	`Staging backend contract OK: ${calls.length} frontend API calls matched ${livePaths.size} live paths.`,
);
