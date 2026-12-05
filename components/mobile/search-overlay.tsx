"use client";

import { useRouter } from "next/navigation";
import { ChevronLeftIcon, ClockIcon, SearchIcon, XIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { runAfterOverlayClose, useOverlay } from "@/components/mobile/use-overlay";
import { useLocale } from "@/lib/i18n";
import type { ServiceCategory, ProviderService } from "@/services/services/types";

const RECENT_KEY = "zemen.recent-searches";

function readRecent(): string[] {
	try {
		const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
		return Array.isArray(raw) ? raw.filter((item) => typeof item === "string").slice(0, 6) : [];
	} catch {
		return [];
	}
}

function saveRecent(query: string) {
	try {
		const next = [query, ...readRecent().filter((item) => item.toLowerCase() !== query.toLowerCase())].slice(0, 6);
		localStorage.setItem(RECENT_KEY, JSON.stringify(next));
	} catch {
		// ignore
	}
}

export function matchesServiceQuery(service: ProviderService, query: string) {
	const q = query.trim().toLowerCase();
	if (!q) return true;
	return [service.serviceName, service.categoryName, service.subCategoryName, service.providerName]
		.filter(Boolean)
		.some((text) => text!.toLowerCase().includes(q));
}

/**
 * Full-screen search: recent searches, matching categories and live service
 * suggestions from data already loaded. Enter shows all results in the
 * Services tab (`/service/services?q=`), so the search is shareable and
 * survives back navigation.
 */
export function SearchOverlay({
	open,
	onClose,
	services,
	categories,
}: {
	open: boolean;
	onClose: () => void;
	services: ProviderService[];
	categories: ServiceCategory[];
}) {
	if (!open || typeof document === "undefined") return null;
	return createPortal(
		<SearchPanel onClose={onClose} services={services} categories={categories} />,
		document.body,
	);
}

function SearchPanel({
	onClose,
	services,
	categories,
}: {
	onClose: () => void;
	services: ProviderService[];
	categories: ServiceCategory[];
}) {
	const { t } = useLocale();
	const router = useRouter();
	const panelRef = useRef<HTMLDivElement>(null);
	const [query, setQuery] = useState("");
	const [recent, setRecent] = useState<string[]>(() => readRecent());
	useOverlay({ open: true, onClose, panelRef });

	const q = query.trim();
	const matchedCategories = useMemo(
		() =>
			q
				? categories.filter((c) => c.categoryName.toLowerCase().includes(q.toLowerCase())).slice(0, 4)
				: [],
		[categories, q],
	);
	const matchedServices = useMemo(
		() => (q ? services.filter((s) => matchesServiceQuery(s, q)).slice(0, 8) : []),
		[services, q],
	);

	function go(href: string, remember?: string) {
		if (remember) saveRecent(remember);
		onClose();
		runAfterOverlayClose(() => router.push(href));
	}

	return (
		<div
			ref={panelRef}
			role="dialog"
			aria-modal="true"
			aria-label={t("commonSearch")}
			tabIndex={-1}
			className="fixed inset-0 z-[var(--z-sheet)] flex flex-col bg-white outline-none animate-[app-fade-in_var(--dur-fast)_ease-out]"
		>
			<form
				role="search"
				onSubmit={(event) => {
					event.preventDefault();
					if (q) go(`/service/services?q=${encodeURIComponent(q)}`, q);
				}}
				className="flex shrink-0 items-center gap-1 border-b border-black/[0.06] px-1.5"
				style={{ paddingTop: "var(--safe-top)" }}
			>
				<button
					type="button"
					onClick={onClose}
					aria-label={t("commonBack")}
					className="pressable touch-target inline-flex items-center justify-center rounded-full"
				>
					<ChevronLeftIcon className="size-6" strokeWidth={2.2} />
				</button>
				<label className="relative my-2 flex-1">
					<span className="sr-only">{t("homeSearchServices")}</span>
					<SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
					<input
						data-autofocus
						type="search"
						enterKeyHint="search"
						autoComplete="off"
						autoCorrect="off"
						spellCheck={false}
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder={t("homeSearchServices")}
						className="h-11 w-full rounded-xl bg-black/[0.05] pr-10 pl-9 text-base outline-none placeholder:text-muted-foreground/80 focus:bg-black/[0.07] [&::-webkit-search-cancel-button]:hidden"
					/>
					{query ? (
						<button
							type="button"
							onClick={() => setQuery("")}
							aria-label={t("commonClear")}
							className="absolute top-1/2 right-1 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"
						>
							<XIcon className="size-4" />
						</button>
					) : null}
				</label>
			</form>

			<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
				{!q ? (
					<>
						{recent.length > 0 ? (
							<section>
								<div className="flex items-center justify-between">
									<h2 className="text-sm font-semibold">{t("searchRecent")}</h2>
									<button
										type="button"
										onClick={() => {
											try {
												localStorage.removeItem(RECENT_KEY);
											} catch {
												// ignore
											}
											setRecent([]);
										}}
										className="min-h-9 px-2 text-xs font-medium text-primary"
									>
										{t("commonClear")}
									</button>
								</div>
								<ul>
									{recent.map((item) => (
										<li key={item}>
											<button
												type="button"
												onClick={() => go(`/service/services?q=${encodeURIComponent(item)}`, item)}
												className="flex min-h-11 w-full items-center gap-3 text-left text-[15px]"
											>
												<ClockIcon className="size-4 text-muted-foreground" aria-hidden />
												{item}
											</button>
										</li>
									))}
								</ul>
							</section>
						) : null}
						<section className="mt-4">
							<h2 className="mb-2 text-sm font-semibold">{t("homeCategories")}</h2>
							<div className="flex flex-wrap gap-2">
								{categories.slice(0, 12).map((category) => (
									<button
										key={category.id}
										type="button"
										onClick={() => go(`/service/services?category=${category.id}`)}
										className="pressable min-h-9 rounded-full bg-black/[0.05] px-3.5 text-[13px] font-medium"
									>
										{category.categoryName}
									</button>
								))}
							</div>
						</section>
					</>
				) : (
					<>
						{matchedCategories.length > 0 ? (
							<ul className="mb-2">
								{matchedCategories.map((category) => (
									<li key={category.id}>
										<button
											type="button"
											onClick={() => go(`/service/services?category=${category.id}`, q)}
											className="flex min-h-11 w-full items-center gap-3 text-left text-[15px]"
										>
											<SearchIcon className="size-4 text-muted-foreground" aria-hidden />
											<span>
												{category.categoryName}
												<span className="ml-1.5 text-xs text-muted-foreground">{t("searchCategory")}</span>
											</span>
										</button>
									</li>
								))}
							</ul>
						) : null}
						{matchedServices.length > 0 ? (
							<ul className="divide-y divide-black/[0.05]">
								{matchedServices.map((service) => (
									<li key={service.id}>
										<button
											type="button"
											onClick={() => go(`/service/services/${service.id}`, q)}
											className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
										>
											<span className="size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
												{service.serviceImage[0] ? (
													// eslint-disable-next-line @next/next/no-img-element
													<img
														src={service.serviceImage[0]}
														alt=""
														loading="lazy"
														decoding="async"
														className="size-full object-cover"
													/>
												) : null}
											</span>
											<span className="min-w-0 flex-1">
												<span className="block truncate text-[15px] font-medium">{service.serviceName}</span>
												<span className="block truncate text-xs text-muted-foreground">
													{[service.subCategoryName ?? service.categoryName, service.providerName]
														.filter(Boolean)
														.join(" · ")}
												</span>
											</span>
										</button>
									</li>
								))}
							</ul>
						) : null}
						<button
							type="button"
							onClick={() => go(`/service/services?q=${encodeURIComponent(q)}`, q)}
							className="pressable mt-3 flex min-h-11 w-full items-center justify-center rounded-xl bg-primary/10 text-sm font-semibold text-primary"
						>
							{t("searchSeeAllResults", { query: q })}
						</button>
					</>
				)}
			</div>
		</div>
	);
}
