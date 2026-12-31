"use client";

import { useSyncExternalStore } from "react";
import { PrinterIcon } from "lucide-react";

import type { ChecklistSection, ToolLocale } from "@/lib/tools/types";

const UI: Record<ToolLocale, { done: (n: number, total: number) => string; print: string; reset: string }> = {
	en: { done: (n, total) => `${n} of ${total} done`, print: "Print", reset: "Clear ticks" },
	am: { done: (n, total) => `ከ${total} ውስጥ ${n} ተጠናቋል`, print: "ያትሙ", reset: "ምልክቶችን ያጥፉ" },
};

const CHANGE_EVENT = "zemen-checklist-change";

function subscribe(onChange: () => void) {
	window.addEventListener("storage", onChange);
	window.addEventListener(CHANGE_EVENT, onChange);
	return () => {
		window.removeEventListener("storage", onChange);
		window.removeEventListener(CHANGE_EVENT, onChange);
	};
}

/** Used when the browser blocks storage: ticks then last until the page closes. */
const memory = new Map<string, string>();

function read(key: string): string {
	try {
		return window.localStorage.getItem(key) ?? memory.get(key) ?? "";
	} catch {
		return memory.get(key) ?? "";
	}
}

function write(key: string, value: string) {
	memory.set(key, value);
	try {
		window.localStorage.setItem(key, value);
	} catch {
		// Storage is blocked; `memory` still holds the ticks.
	}
	window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function ToolChecklist({ slug, locale, sections }: { slug: string; locale: ToolLocale; sections: ChecklistSection[] }) {
	const key = `zemen.checklist.${slug}`;
	const stored = useSyncExternalStore(subscribe, () => read(key), () => "");
	const ticked = new Set(stored.split(",").filter(Boolean));
	const total = sections.reduce((sum, section) => sum + section.items.length, 0);
	const ui = UI[locale];

	function toggle(id: string) {
		const next = new Set(ticked);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		write(key, [...next].join(","));
	}

	return (
		<div>
			<div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-black/10 pb-4">
				<p className="font-semibold text-[#0f1a0c]" aria-live="polite">
					{ui.done(ticked.size, total)}
				</p>
				<button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline print:hidden">
					<PrinterIcon className="size-4" aria-hidden />
					{ui.print}
				</button>
				{ticked.size > 0 ? (
					<button type="button" onClick={() => write(key, "")} className="min-h-11 font-medium text-[#3d5240] hover:underline print:hidden">
						{ui.reset}
					</button>
				) : null}
			</div>
			<div className="mt-8 grid gap-x-12 gap-y-10 md:grid-cols-2">
				{sections.map((section, sectionIndex) => (
					<fieldset key={section.title} className="break-inside-avoid">
						<legend className="text-xl font-bold text-[#0f1a0c]">{section.title}</legend>
						<ul className="mt-3">
							{section.items.map((item, itemIndex) => {
								const id = `${sectionIndex}-${itemIndex}`;
								return (
									<li key={id}>
										<label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-base leading-relaxed text-[#142610]">
											<input
												type="checkbox"
												checked={ticked.has(id)}
												onChange={() => toggle(id)}
												className="mt-1 size-5 shrink-0 accent-[#174309]"
											/>
											{item}
										</label>
									</li>
								);
							})}
						</ul>
					</fieldset>
				))}
			</div>
		</div>
	);
}
