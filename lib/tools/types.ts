import type { CalculatorId } from "@/lib/tools/calculate";

export type ToolLocale = "en" | "am";

export type ToolField = {
	id: string;
	label: string;
	help?: string;
} & (
	| { type: "number"; value: number; min?: number; max?: number; step?: number; unit?: string }
	| { type: "select"; value: string; options: { value: string; label: string }[] }
);

export type ChecklistSection = { title: string; items: string[] };

export type ToolCopy = {
	/** Short name for cards, breadcrumbs and links. */
	name: string;
	title: string;
	h1: string;
	description: string;
	intro: string;
	/** How the result is worked out, and what it leaves out. */
	method: string[];
	faqs: { question: string; answer: string }[];
	fields?: ToolField[];
	checklist?: ChecklistSection[];
};

export type ToolSourceId = "che" | "sameclean" | "zemenHousemaid" | "zemenCarpet" | "zemenIndex";

export type ToolDefinition = {
	slug: string;
	calculator?: CalculatorId;
	/** Service page the booking button opens. */
	serviceHref: string;
	related: string[];
	sources: ToolSourceId[];
	en: ToolCopy;
	am: ToolCopy;
};
