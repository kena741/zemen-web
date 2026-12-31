"use client";

import { useCallback, useEffect, useState } from "react";
import {
	CheckCircle2Icon,
	Clock3Icon,
	DownloadIcon,
	FileTextIcon,
	LoaderCircleIcon,
	UploadIcon,
} from "lucide-react";

import { ProfileBackLink } from "@/components/provider/profile-back-link";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n";
import { formatDateTime } from "@/services/bookings/types";
import {
	acknowledgeDocumentDelivery,
	fetchProviderDocumentDeliveries,
	fetchProviderDocumentRequests,
	isSignatureRequiredDelivery,
	resolveProviderDocumentUrl,
	uploadSignedDocumentDelivery,
	type ProviderDocumentDelivery,
	type ProviderDocumentRequest,
} from "@/services/provider/documentsApi";
import { uploadVerifyDocument } from "@/services/auth/verificationApi";
import { useAuth } from "@/store/useAuth";

const LOADING_ROWS = [0, 1];

export default function ProviderDocumentsPage() {
	const { t } = useLocale();
	const { user } = useAuth();
	const providerId = user?.provider?.id ?? "";
	const [deliveries, setDeliveries] = useState<ProviderDocumentDelivery[]>([]);
	const [requests, setRequests] = useState<ProviderDocumentRequest[]>([]);
	const [requestFiles, setRequestFiles] = useState<Record<string, File | null>>({});
	const [signedFiles, setSignedFiles] = useState<Record<string, File | null>>({});
	const [loading, setLoading] = useState(true);
	const [busyId, setBusyId] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [message, setMessage] = useState<string | null>(null);

	const fetchDocuments = useCallback(async () => {
		const [deliveryResult, pendingResult, submittedResult] = await Promise.all([
			fetchProviderDocumentDeliveries(),
			fetchProviderDocumentRequests("pending"),
			fetchProviderDocumentRequests("submitted"),
		]);
		return { deliveryResult, pendingResult, submittedResult };
	}, []);

	const applyDocuments = useCallback(
		({ deliveryResult, pendingResult, submittedResult }: Awaited<
			ReturnType<typeof fetchDocuments>
		>) => {
		setDeliveries(deliveryResult.deliveries);
		setRequests([...pendingResult.requests, ...submittedResult.requests]);
		setError(
			deliveryResult.error ??
				pendingResult.error ??
				submittedResult.error,
		);
		setLoading(false);
		},
		[],
	);

	const loadDocuments = useCallback(async () => {
		applyDocuments(await fetchDocuments());
	}, [applyDocuments, fetchDocuments]);

	useEffect(() => {
		let cancelled = false;
		async function loadInitialDocuments() {
			const results = await fetchDocuments();
			if (!cancelled) applyDocuments(results);
		}
		void loadInitialDocuments();
		return () => {
			cancelled = true;
		};
	}, [applyDocuments, fetchDocuments]);

	async function acknowledge(deliveryId: string) {
		setBusyId(deliveryId);
		setError(null);
		setMessage(null);
		const result = await acknowledgeDocumentDelivery(deliveryId);
		if (result.error) {
			setError(result.error);
		} else {
			setMessage(t("providerDocumentsAcknowledged"));
			await loadDocuments();
		}
		setBusyId(null);
	}

	async function uploadSigned(deliveryId: string, file: File | null) {
		if (!file) {
			setError(t("providerDocumentsChooseFile"));
			return;
		}
		setBusyId(deliveryId);
		setError(null);
		setMessage(null);
		const result = await uploadSignedDocumentDelivery(deliveryId, file);
		if (result.error) {
			setError(result.error);
		} else {
			setSignedFiles((current) => ({ ...current, [deliveryId]: null }));
			setMessage(t("providerDocumentsSignedSubmitted"));
			await loadDocuments();
		}
		setBusyId(null);
	}

	async function submitRequest(
		request: ProviderDocumentRequest,
		file: File | null,
	) {
		if (!file) {
			setError(t("providerDocumentsChooseFile"));
			return;
		}
		if (!providerId) {
			setError(t("providerDocumentsProviderMissing"));
			return;
		}
		setBusyId(request.id);
		setError(null);
		setMessage(null);
		const result = await uploadVerifyDocument({
			providerId,
			providerName: user?.provider?.fullName ?? user?.name ?? "",
			providerEmail: user?.email ?? "",
			documentId: request.documentId,
			file,
		});
		if (result.error) {
			setError(result.error);
		} else {
			setRequestFiles((current) => ({ ...current, [request.id]: null }));
			setMessage(t("providerDocumentsRequestSubmitted"));
			await loadDocuments();
		}
		setBusyId(null);
	}

	return (
		<div className="mx-auto max-w-3xl">
			<div className="px-4 py-5 lg:px-0">
				<ProfileBackLink href="/provider/profile" label={t("profileTitle")} />
				<h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">
					{t("providerDocumentsTitle")}
				</h1>
				<p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
					{t("providerDocumentsIntro")}
				</p>

				{error ? (
					<div
						role="alert"
						className="mt-5 rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive"
					>
						{error}
					</div>
				) : null}
				{message ? (
					<div
						role="status"
						className="mt-5 rounded-xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm text-primary"
					>
						{message}
					</div>
				) : null}

				<section className="mt-8">
					<h2 className="text-lg font-semibold text-foreground">
						{t("providerDocumentsSharedHeading")}
					</h2>
					<div className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
						{loading ? (
							<div className="space-y-3 p-4">
								{LOADING_ROWS.map((row) => (
									<div
										key={row}
										className="h-20 animate-pulse rounded-lg bg-muted/60"
									/>
								))}
							</div>
						) : deliveries.length === 0 ? (
							<p className="px-4 py-8 text-sm text-muted-foreground">
								{t("providerDocumentsEmptyShared")}
							</p>
						) : (
							deliveries.map((delivery) => {
								const signatureRequired = isSignatureRequiredDelivery(
									delivery.deliveryType,
								);
								const isSigned =
									Boolean(delivery.signedDocumentUrl) ||
									delivery.status === "signed_uploaded";
								const isAcknowledged =
									Boolean(delivery.acknowledgedAt) ||
									delivery.status === "acknowledged";
								const sourceUrl = resolveProviderDocumentUrl(
									delivery.storagePath,
								);
								const isBusy = busyId === delivery.id;

								return (
									<article
										key={delivery.id}
										className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between"
									>
										<div className="min-w-0">
											<div className="flex flex-wrap items-center gap-2">
												<FileTextIcon className="size-4 shrink-0 text-primary" />
												<h3 className="font-semibold text-foreground">
													{delivery.documentTitle ??
														delivery.fileName ??
														t("providerDocumentsDefaultTitle")}
												</h3>
												<span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
													{signatureRequired
														? isSigned
															? t("providerDocumentsSignedSubmitted")
															: t("providerDocumentsSignatureRequired")
														: isAcknowledged
															? t("providerDocumentsAcknowledged")
															: t("providerDocumentsAcknowledge")}
												</span>
											</div>
											{delivery.note ? (
												<p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
													{delivery.note}
												</p>
											) : null}
											{delivery.sentAt ? (
												<p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
													<Clock3Icon className="size-3.5" />
													{t("providerDocumentsSentAt")}{" "}
													{formatDateTime(delivery.sentAt)}
												</p>
											) : null}
											{sourceUrl ? (
												<a
													href={sourceUrl}
													target="_blank"
													rel="noreferrer"
													className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
												>
													<DownloadIcon className="size-4" />
													{t("providerDocumentsDownload")}
												</a>
											) : (
												<p className="mt-3 text-sm text-muted-foreground">
													{t("providerDocumentsFileUnavailable")}
												</p>
											)}
											{isSigned && delivery.signedDocumentUrl ? (
												<a
													href={delivery.signedDocumentUrl}
													target="_blank"
													rel="noreferrer"
													className="mt-2 block text-sm font-medium text-primary underline-offset-4 hover:underline"
												>
													{t("providerDocumentsViewSignedCopy")}
												</a>
											) : null}
										</div>

										{signatureRequired && !isSigned ? (
											<div className="w-full shrink-0 sm:max-w-xs">
												<label className="block text-sm font-medium text-foreground">
													{t("providerDocumentsSignedFile")}
													<input
														type="file"
														accept="application/pdf,.pdf"
														aria-label={t("providerDocumentsSignedFile")}
														className="mt-2 block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-xs file:font-medium file:text-foreground"
														onChange={(event) => {
															setSignedFiles((current) => ({
																...current,
																[delivery.id]:
																	event.target.files?.[0] ?? null,
															}));
															event.target.value = "";
														}}
														disabled={isBusy}
													/>
												</label>
												{signedFiles[delivery.id] ? (
													<p className="mt-1 truncate text-xs text-muted-foreground">
														{t("providerDocumentsSelectedFile")}{" "}
														{signedFiles[delivery.id]?.name}
													</p>
												) : null}
												<p className="mt-1 text-xs text-muted-foreground">
													{t("providerDocumentsPdfHint")}
												</p>
												<Button
													type="button"
													className="mt-3 w-full"
													disabled={isBusy || !signedFiles[delivery.id]}
													onClick={() =>
														void uploadSigned(
															delivery.id,
															signedFiles[delivery.id] ?? null,
														)
													}
												>
													{isBusy ? (
														<LoaderCircleIcon className="size-4 animate-spin" />
													) : (
														<UploadIcon className="size-4" />
													)}
													{t("providerDocumentsSubmitSigned")}
												</Button>
											</div>
										) : null}

										{!signatureRequired && !isAcknowledged ? (
											<Button
												type="button"
												variant="outline"
												disabled={isBusy}
												onClick={() => void acknowledge(delivery.id)}
											>
												{isBusy ? (
													<LoaderCircleIcon className="size-4 animate-spin" />
												) : (
													<CheckCircle2Icon className="size-4" />
												)}
												{t("providerDocumentsAcknowledgeAction")}
											</Button>
										) : null}
									</article>
								);
							})
						)}
					</div>
				</section>

				<section className="mt-9">
					<h2 className="text-lg font-semibold text-foreground">
						{t("providerDocumentsRequestsHeading")}
					</h2>
					<div className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
						{loading ? (
							<div className="space-y-3 p-4">
								{LOADING_ROWS.map((row) => (
									<div
										key={row}
										className="h-24 animate-pulse rounded-lg bg-muted/60"
									/>
								))}
							</div>
						) : requests.length === 0 ? (
							<p className="px-4 py-8 text-sm text-muted-foreground">
								{t("providerDocumentsEmptyRequests")}
							</p>
						) : (
							requests.map((request) => {
								const pending = request.status.toLowerCase() === "pending";
								const isBusy = busyId === request.id;
								return (
									<article
										key={request.id}
										className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between"
									>
										<div className="min-w-0">
											<div className="flex flex-wrap items-center gap-2">
												<h3 className="font-semibold text-foreground">
													{request.documentName ??
														t("providerDocumentsDefaultTitle")}
												</h3>
												<span
													className={
														pending
															? "rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
															: "rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
													}
												>
													{pending
														? t("providerDocumentsActionRequired")
														: t("providerDocumentsRequestSubmitted")}
												</span>
											</div>
											{request.documentDescription ? (
												<p className="mt-1 text-sm text-muted-foreground">
													{request.documentDescription}
												</p>
											) : null}
											{request.note ? (
												<p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
													{t("providerDocumentsRequestNote")}: {request.note}
												</p>
											) : null}
											{request.createdAt ? (
												<p className="mt-2 text-xs text-muted-foreground">
													{t("providerDocumentsRequestedAt")}{" "}
													{formatDateTime(request.createdAt)}
												</p>
											) : null}
										</div>

										{pending ? (
											<div className="w-full shrink-0 sm:max-w-xs">
												<label className="block text-sm font-medium text-foreground">
													{t("providerDocumentsChooseFile")}
													<input
														type="file"
														accept="image/*,.pdf"
														aria-label={t("providerDocumentsChooseFile")}
														className="mt-2 block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-xs file:font-medium file:text-foreground"
														onChange={(event) =>
															setRequestFiles((current) => ({
																...current,
																[request.id]:
																	event.target.files?.[0] ?? null,
															}))
														}
														disabled={isBusy}
													/>
												</label>
												{requestFiles[request.id] ? (
													<p className="mt-1 truncate text-xs text-muted-foreground">
														{t("providerDocumentsSelectedFile")}{" "}
														{requestFiles[request.id]?.name}
													</p>
												) : null}
												<Button
													type="button"
													className="mt-3 w-full"
													disabled={isBusy || !requestFiles[request.id]}
													onClick={() =>
														void submitRequest(
															request,
															requestFiles[request.id] ?? null,
														)
													}
												>
													{isBusy ? (
														<LoaderCircleIcon className="size-4 animate-spin" />
													) : (
														<UploadIcon className="size-4" />
													)}
													{t("providerDocumentsSubmitRequest")}
												</Button>
											</div>
										) : null}
									</article>
								);
							})
						)}
					</div>
				</section>
			</div>
		</div>
	);
}
