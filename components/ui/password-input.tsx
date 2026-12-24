"use client";

import { useState, type ComponentProps } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";

import { Input } from "@/components/ui/input";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function PasswordInput({
	className,
	...props
}: Omit<ComponentProps<typeof Input>, "type">) {
	const { t } = useLocale();
	const [visible, setVisible] = useState(false);

	return (
		<div className="relative">
			<Input
				{...props}
				type={visible ? "text" : "password"}
				className={cn("pr-10", className)}
			/>
			<button
				type="button"
				aria-label={visible ? t("hidePassword") : t("showPassword")}
				aria-pressed={visible}
				onClick={() => setVisible((value) => !value)}
				className="absolute top-1/2 right-1.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				{visible ? (
					<EyeOffIcon className="size-4" aria-hidden />
				) : (
					<EyeIcon className="size-4" aria-hidden />
				)}
			</button>
		</div>
	);
}
