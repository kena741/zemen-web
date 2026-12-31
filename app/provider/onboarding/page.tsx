"use client";

import { useEffect, useRef, useState } from "react";
import { FileUpIcon, ImageIcon, XIcon } from "lucide-react";

import { ProfileBackLink } from "@/components/provider/profile-back-link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { uploadVerifyDocument } from "@/services/auth/verificationApi";
import {
	fetchProviderCompany,
	saveProviderCompanyDetails,
	uploadCompanyBanner,
} from "@/services/provider/companyApi";
import {
	fetchBusinessLicenseDocument,
	fetchProviderVerifyDocuments,
	type IdentityDocument,
} from "@/services/provider/documentsApi";
import { useAuth } from "@/store/useAuth";

type Form = {
	companyName: string;
	industry: string;
	headquarters: string;
	companySize: string;
	founded: string;
	profileBio: string;
};

const EMPTY: Form = {
	companyName: "",
	industry: "",
	headquarters: "",
	companySize: "",
	founded: "",
	profileBio: "",
};

function UploadCard({
	title,
	hint,
	imageSrc,
	required,
	requiredLabel,
	changeLabel,
	onPick,
	onClear,
	icon,
}: {
	title: string;
	hint: string;
	imageSrc: string | null;
	required?: boolean;
	requiredLabel?: string;
	changeLabel: string;
	onPick: (file: File) => void;
	onClear?: () => void;
	icon: React.ReactNode;
}) {
	const inputRef = useRef<HTMLInputElement>(null);
	return (
		<section
			className={cn(
				"rounded-2xl border p-3",
				required
					? "border-primary/25 bg-primary/[0.04]"
					: "border-border bg-card",
			)}
		>
			<div className="mb-2.5 flex items-center justify-between gap-2 px-1">
				<h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
				{required && requiredLabel ? (
					<span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
						{requiredLabel}
					</span>
				) : null}
			</div>
			<input
				ref={inputRef}
				type="file"
				accept="image/*"
				className="sr-only"
				tabIndex={-1}
				onChange={(e) => {
					const f = e.target.files?.[0];
					if (f) onPick(f);
					e.target.value = "";
				}}
			/>
			<button
				type="button"
				onClick={() => inputRef.current?.click()}
				aria-label={title}
				className={cn(
					"group relative flex min-h-36 w-full items-center justify-center overflow-hidden rounded-xl border border-dashed text-center transition-colors",
					"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
					required
						? "border-primary/30 bg-primary/[0.05] hover:bg-primary/[0.08]"
						: "border-border bg-muted/40 hover:bg-muted/70",
				)}
			>
				{imageSrc ? (
					<>
						{/* eslint-disable-next-line @next/next/no-img-element */}
						<img
							src={imageSrc}
							alt=""
							className="absolute inset-0 size-full object-cover"
						/>
						<span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-3 py-1 text-[12px] font-semibold text-white">
							{changeLabel}
						</span>
					</>
				) : (
					<span className="flex flex-col items-center gap-1 px-4 py-6">
						<span
							className={cn(
								"mb-1 flex size-11 items-center justify-center rounded-full",
								required
									? "bg-primary/10 text-primary"
									: "bg-muted text-muted-foreground",
							)}
						>
							{icon}
						</span>
						<span
							className={cn(
								"text-[14px] font-semibold",
								required ? "text-primary" : "text-foreground",
							)}
						>
							{hint}
						</span>
					</span>
				)}
			</button>
			{onClear && imageSrc ? (
				<button
					type="button"
					onClick={onClear}
					className="mt-2 inline-flex items-center gap-1 px-1 text-[12px] font-medium text-muted-foreground hover:text-foreground"
				>
					<XIcon className="size-3.5" aria-hidden />
					Remove new selection
				</button>
			) : null}
		</section>
	);
}

function Field({
	id,
	label,
	children,
}: {
	id: string;
	label: string;
	children: React.ReactNode;
}) {
	return (
		<div className="min-w-0">
			<Label htmlFor={id} className="text-[14px] font-medium">
				{label}
			</Label>
			<div className="mt-2">{children}</div>
		</div>
	);
}

export default function ProviderOnboardingPage() {
	const { t } = useLocale();
	const { user } = useAuth();
	const providerId = user?.provider?.id ?? "";

	const [form, setForm] = useState<Form>({
		...EMPTY,
		headquarters: user?.provider?.address ?? "",
	});
	const [website, setWebsite] = useState("");
	const [remoteBanner, setRemoteBanner] = useState<string | null>(null);
	const [bannerFile, setBannerFile] = useState<File | null>(null);
	const [bannerPreview, setBannerPreview] = useState<string | null>(null);

	const [licenseDoc, setLicenseDoc] = useState<IdentityDocument | null>(null);
	const [remoteLicense, setRemoteLicense] = useState<string | null>(null);
	const [licenseFile, setLicenseFile] = useState<File | null>(null);
	const [licensePreview, setLicensePreview] = useState<string | null>(null);

	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const previewsRef = useRef<{ banner: string | null; license: string | null }>({
		banner: null,
		license: null,
	});

	useEffect(() => {
		const previews = previewsRef.current;
		return () => {
			if (previews.banner) URL.revokeObjectURL(previews.banner);
			if (previews.license) URL.revokeObjectURL(previews.license);
		};
	}, []);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			const [companyRes, license] = await Promise.all([
				fetchProviderCompany(),
				fetchBusinessLicenseDocument(),
			]);
			if (cancelled) return;
			if (companyRes.error) setError(companyRes.error);
			const c = companyRes.company;
			if (c) {
				setForm((prev) => ({
					companyName: c.companyName,
					industry: c.industry,
					headquarters: c.headquarters || prev.headquarters,
					companySize: c.companySize,
					founded: c.founded,
					profileBio: c.profileBio,
				}));
				setWebsite(c.website);
				setRemoteBanner(c.bannerImage);
			}
			setLicenseDoc(license);
			if (license && providerId) {
				const docs = await fetchProviderVerifyDocuments(providerId);
				if (cancelled) return;
				setRemoteLicense(docs.byDocumentId[license.id]?.documentImage ?? null);
			}
			setLoading(false);
		})();
		return () => {
			cancelled = true;
		};
	}, [providerId]);

	function setField<K extends keyof Form>(key: K, value: Form[K]) {
		setSaved(false);
		setForm((prev) => ({ ...prev, [key]: value }));
	}

	function pickBanner(file: File) {
		if (previewsRef.current.banner) URL.revokeObjectURL(previewsRef.current.banner);
		const url = URL.createObjectURL(file);
		previewsRef.current.banner = url;
		setBannerFile(file);
		setBannerPreview(url);
		setSaved(false);
	}

	function clearBanner() {
		if (previewsRef.current.banner) URL.revokeObjectURL(previewsRef.current.banner);
		previewsRef.current.banner = null;
		setBannerFile(null);
		setBannerPreview(null);
	}

	function pickLicense(file: File) {
		if (previewsRef.current.license) URL.revokeObjectURL(previewsRef.current.license);
		const url = URL.createObjectURL(file);
		previewsRef.current.license = url;
		setLicenseFile(file);
		setLicensePreview(url);
		setSaved(false);
	}

	function clearLicense() {
		if (previewsRef.current.license) URL.revokeObjectURL(previewsRef.current.license);
		previewsRef.current.license = null;
		setLicenseFile(null);
		setLicensePreview(null);
	}

	async function save() {
		if (!providerId || busy) return;
		setBusy(true);
		setError(null);
		setSaved(false);

		let bannerUrl = remoteBanner;
		if (bannerFile) {
			const up = await uploadCompanyBanner(bannerFile);
			if (up.error || !up.url) {
				setError(up.error ?? "Banner upload failed");
				setBusy(false);
				return;
			}
			bannerUrl = up.url;
		}

		if (licenseFile && licenseDoc) {
			const up = await uploadVerifyDocument({
				providerId,
				providerName: user?.provider?.fullName ?? user?.name ?? "",
				providerEmail: user?.email ?? "",
				documentId: licenseDoc.id,
				file: licenseFile,
				previousImageUrl: remoteLicense,
			});
			if (up.error) {
				setError(up.error);
				setBusy(false);
				return;
			}
		}

		const res = await saveProviderCompanyDetails({
			...form,
			bannerImage: bannerUrl,
			website,
		});
		if (res.error) {
			setError(res.error);
			setBusy(false);
			return;
		}

		// Reload so the form reflects exactly what the server stored.
		const [fresh, docs] = await Promise.all([
			fetchProviderCompany(),
			licenseDoc && providerId
				? fetchProviderVerifyDocuments(providerId)
				: Promise.resolve(null),
		]);
		if (fresh.company) setRemoteBanner(fresh.company.bannerImage);
		if (docs && licenseDoc) {
			setRemoteLicense(docs.byDocumentId[licenseDoc.id]?.documentImage ?? null);
		}
		clearBanner();
		clearLicense();
		setBusy(false);
		setSaved(true);
	}

	const disabled = busy || loading;

	return (
		<div className="mx-auto max-w-lg px-4 py-6 pb-28">
			<ProfileBackLink href="/provider/verify-id" label={t("verifyId")} />
			<h1 className="admin-page-title mt-2">{t("companyDetails")}</h1>

			{error ? (
				<p
					role="alert"
					className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-[14px] text-destructive"
				>
					{error}
				</p>
			) : null}
			{saved ? (
				<p
					role="status"
					className="mt-4 rounded-xl bg-primary/10 px-4 py-3 text-[14px] text-primary"
				>
					{t("providerOnboardingSaved")}
				</p>
			) : null}

			{loading ? (
				<div className="mt-6 space-y-4" aria-busy>
					<div className="h-44 animate-pulse rounded-2xl bg-muted/60" />
					<div className="h-44 animate-pulse rounded-2xl bg-muted/60" />
					<div className="h-12 animate-pulse rounded-xl bg-muted/60" />
					<div className="h-12 animate-pulse rounded-xl bg-muted/60" />
				</div>
			) : (
				<form
					className="mt-6 space-y-5"
					onSubmit={(e) => {
						e.preventDefault();
						void save();
					}}
				>
					{licenseDoc ? (
						<UploadCard
							title={licenseDoc.name}
							hint={t("uploadDocument")}
							imageSrc={licensePreview ?? remoteLicense}
							required
							requiredLabel={t("providerVerifyRequired")}
							changeLabel={t("providerVerifyChange")}
							onPick={pickLicense}
							onClear={licensePreview ? clearLicense : undefined}
							icon={<FileUpIcon className="size-5" aria-hidden />}
						/>
					) : null}

					<UploadCard
						title="Company Banner"
						hint="Upload banner"
						imageSrc={bannerPreview ?? remoteBanner}
						changeLabel={t("providerVerifyChange")}
						onPick={pickBanner}
						onClear={bannerPreview ? clearBanner : undefined}
						icon={<ImageIcon className="size-5" aria-hidden />}
					/>

					<Field id="company-name" label={t("providerCompanyName")}>
						<Input
							id="company-name"
							value={form.companyName}
							onChange={(e) => setField("companyName", e.target.value)}
							placeholder="Enter company name"
							autoComplete="organization"
						/>
					</Field>
					<Field id="company-industry" label="Industry">
						<Input
							id="company-industry"
							value={form.industry}
							onChange={(e) => setField("industry", e.target.value)}
							placeholder="Enter industry"
						/>
					</Field>
					<Field id="company-hq" label="Headquarters">
						<Input
							id="company-hq"
							value={form.headquarters}
							onChange={(e) => setField("headquarters", e.target.value)}
							placeholder="Enter headquarters"
							autoComplete="street-address"
						/>
					</Field>
					<div className="grid grid-cols-2 gap-3">
						<Field id="company-size" label="Company Size">
							<Input
								id="company-size"
								value={form.companySize}
								onChange={(e) => setField("companySize", e.target.value)}
								placeholder="e.g. 1-10"
							/>
						</Field>
						<Field id="company-founded" label="Founded">
							<Input
								id="company-founded"
								value={form.founded}
								onChange={(e) => setField("founded", e.target.value)}
								placeholder="e.g. 2018"
								inputMode="numeric"
							/>
						</Field>
					</div>
					<Field id="company-bio" label="Profile Bio">
						<textarea
							id="company-bio"
							value={form.profileBio}
							onChange={(e) => setField("profileBio", e.target.value)}
							placeholder="Tell customers about your company"
							rows={4}
							className="w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2.5 text-[14px] leading-snug placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
						/>
					</Field>

					<div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pl-60">
						<button
							type="submit"
							disabled={disabled}
							className={cn(
								"pointer-events-auto h-12 w-full max-w-lg rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground shadow-md transition-colors",
								"hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2",
								"disabled:cursor-not-allowed disabled:opacity-50",
							)}
						>
							{busy ? t("commonSaving") : t("commonSave")}
						</button>
					</div>
				</form>
			)}
		</div>
	);
}
