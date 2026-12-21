import { marketingDisplay } from "@/lib/marketing-fonts";

export default function HomeLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<div className={`marketing-type ${marketingDisplay.variable}`}>{children}</div>
	);
}
