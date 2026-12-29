"use client";

import { useCallback, useEffect, useState } from "react";
import {
	CheckCircle2Icon,
	Clock3Icon,
	DownloadIcon,
	FileTextIcon,
	LoaderCircleIcon,
	Trash2Icon,
	UploadIcon,
} from "lucide-react";

import { ProfileBackLink } from "@/components/provider/profile-back-link";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n";
import { formatDateTime } from "@/services/bookings/types";
import {
	acknowledgeCustomerDocumentDelivery,
	customerDocumentStatus,
	deleteCustomerDocument,
	fetchCustomerDocumentCatalog,
	fetchCustomerDocumentDeliveries,
	fetchCustomerDocumentRequests,
	fetchCustomerDocuments,
	isSignatureRequiredDelivery,
	resolveCustomerDocumentUrl,
	submitCustomerDocument,
	uploadSignedCustomerDocumentDelivery,
	type CustomerDocumentDelivery,
	type CustomerDocumentRequest,
	type CustomerVerifyDocument,
	type IdentityDocument,
	type VerifyDocStatus,
} from "@/services/customer/documentsApi";
import { useAuth } from "@/store/useAuth";

const LOADING_ROWS = [0, 1];

function validateUpload(file: File): string | null {
	const name = file.name.toLowerCase();
	const isPdf = name.endsWith(".pdf") || file.type === "application/pdf";
	const isImage = file.type.startsWith("image/");
	if (!isPdf && !isImage) return "Select an image or PDF file.";
	if (file.size > 10 * 1024 * 1024) return "The file must be no larger than 10 MB.";
	return null;
}

function statusLabel(
	status: VerifyDocStatus,
	t: (key: Parameters<ReturnType<typeof useLocale>["t"]>[0]) => string,
): string {
	if (status === "approved") return t("customerDocumentsStatusApproved");
	if (status === "rejected") return t("customerDocumentsStatusRejected");
	return t("customerDocumentsStatusPending");
}

function statusClass(status: VerifyDocStatus): string {
	if (status === "approved") {
		return "bg-emerald-500/12 text-emerald-700";
	}
	if (status === "rejected") return "bg-red-500/12 text-red-700";
	return "bg-amber-500/14 text-amber-800";
}

export default function CustomerDocumentsPage() {
	const { t } = useLocale();
	const { user } = useAuth();
	const [deliveries, setDeliveries] = useState<CustomerDocumentDelivery[]>([]);
	const [requests, setRequests] = useState<CustomerDocumentRequest[]>([]);
	const [documents, setDocuments] = useState<CustomerVerifyDocument[]>([]);
	const [catalog, setCatalog] = useState<IdentityDocument[]>([]);
	const [requestFiles, setRequestFiles] = useState<Record<string, File | null>>({});
	const [signedFiles, setSignedFiles] = useState<Record<string, File | null>>({});
	const [docTypeId, setDocTypeId] = useState("");
	const [docFile, setDocFile] = useState<File | null>(null);
	const [docInputKey, setDocInputKey] = useState(0);
	const [loading, setLoading] = useState(true);
	const [busyId, setBusyId] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [message, setMessage] = useState<string | null>(null);

	const fetchDocumentsData = useCallback(async () => {
		const [
			deliveryResult,
			pendingResult,
			submittedResult,
			mineResult,
			catalogResult,
		] = await Promise.all([
			fetchCustomerDocumentDeliveries(),
			fetchCustomerDocumentRequests("pending"),
			fetchCustomerDocumentRequests("submitted"),
			fetchCustomerDocuments(),
			fetchCustomerDocumentCatalog(),
		]);
		return { deliveryResult, pendingResult, submittedResult, mineResult, catalogResult };
	}, []);

	const applyDocuments = useCallback(
		(results: Awaited<ReturnType<typeof fetchDocumentsData>>) => {
			const {
				deliveryResult,
				pendingResult,
				submittedResult,
				mineResult,
				catalogResult,
			} = results;
			setDeliveries(deliveryResult.deliveries);
			setRequests([...pendingResult.requests, ...submittedResult.requests]);
			setDocuments(mineResult.documents);
			setCatalog(catalogResult.documents);
			setDocTypeId((current) => current || catalogResult.documents[0]?.id || "");
			setError(
				deliveryResult.error ??
					pendingResult.error ??
					submittedResult.error ??
					mineResult.error ??
					catalogResult.error,
			);
			setLoading(false);
		},
		[],
	);

	const loadDocuments = useCallback(async () => {
		applyDocuments(await fetchDocumentsData());
	}, [applyDocuments, fetchDocumentsData]);

	useEffect(() => {
		let cancelled = false;
		async function loadInitialDocuments() {
			const results = await fetchDocumentsData();
			if (!cancelled) applyDocuments(results);
		}
		void loadInitialDocuments();
		return () => {
			cancelled = true;
		};
	}, [applyDocuments, fetchDocumentsData]);

	async function acknowledge(deliveryId: string) {
		setBusyId(deliveryId);
		setError(null);
		setMessage(null);
		const result = await acknowledgeCustomerDocumentDelivery(deliveryId);
		if (result.error) setError(result.error);
		else {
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
		const result = await uploadSignedCustomerDocumentDelivery(deliveryId, file);
		if (result.error) setError(result.error);
		else {
			setSignedFiles((current) => ({ ...current, [deliveryId]: null }));
			setMessage(t("providerDocumentsSignedSubmitted"));
			await loadDocuments();
		}
		setBusyId(null);
	}

	async function submitVerification(documentId: string, file: File | null) {
		if (!file) {
			setError(t("providerDocumentsChooseFile"));
			return;
		}
		if (!documentId) {
			setError(t("customerDocumentsSelectDocument"));
			return;
		}
		const validation = validateUpload(file);
		if (validation) {
			setError(validation);
			return;
		}
		setBusyId(documentId);
		setError(null);
		setMessage(null);
		const result = await submitCustomerDocument({
			documentId,
			file,
			customerName: user?.customer?.fullName ?? user?.name ?? null,
			customerEmail: user?.customer?.email ?? user?.email ?? null,
		});
		if (result.error) setError(result.error);
		else {
			setRequestFiles((current) => ({ ...current, [documentId]: null }));
			setDocFile(null);
			setDocInputKey((key) => key + 1);
			setMessage(t("customerDocumentsSubmittedMessage"));
			await loadDocuments();
		}
		setBusyId(null);
	}

	async function removeDocument(doc: CustomerVerifyDocument) {
		setBusyId(doc.id);
		setError(null);
		setMessage(null);
		const result = await deleteCustomerDocument(doc.id, doc.documentImage);
		if (result.error) setError(result.error);
		else {
			setMessage(t("customerDocumentsDeletedMessage"));
			await loadDocuments();
		}
		setBusyId(null);
	}

	return (
		<div className="mx-auto max-w-3xl px-4 py-5 pb-12 md:px-6 lg:px-0">
			<ProfileBackLink href="/service/profile" label={t("profileTitle")} />
			<h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">
				{t("customerDocumentsTitle")}
			</h1>
			<p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
				{t("customerDocumentsIntro")}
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
					{t("customerDocumentsSharedHeading")}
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
							const sourceUrl = resolveCustomerDocumentUrl(delivery.storagePath);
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
					{t("customerDocumentsRequestsHeading")}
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
							const isBusy = busyId === request.documentId;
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
													key={`${request.id}-${Boolean(requestFiles[request.id])}`}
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
											<p className="mt-1 text-xs text-muted-foreground">
												{t("customerDocumentsFileHint")}
											</p>
											<Button
												type="button"
												className="mt-3 w-full"
												disabled={isBusy || !requestFiles[request.id]}
												onClick={() =>
													void submitVerification(
														request.documentId,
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

			<section className="mt-9">
				<h2 className="text-lg font-semibold text-foreground">
					{t("customerDocumentsMyHeading")}
				</h2>
				<div className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
					{loading ? (
						<div className="space-y-3 p-4">
							{LOADING_ROWS.map((row) => (
								<div
									key={row}
									className="h-16 animate-pulse rounded-lg bg-muted/60"
								/>
							))}
						</div>
					) : documents.length === 0 ? (
						<p className="px-4 py-8 text-sm text-muted-foreground">
							{t("customerDocumentsEmptyMine")}
						</p>
					) : (
						documents.map((doc) => {
							const status = customerDocumentStatus(doc);
							const isBusy = busyId === doc.id;
							return (
								<article
									key={doc.id}
									className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
								>
									<div className="min-w-0">
										<div className="flex flex-wrap items-center gap-2">
											<h3 className="font-semibold text-foreground">
												{doc.documentName ??
													t("providerDocumentsDefaultTitle")}
											</h3>
											<span
												className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(status)}`}
											>
												{statusLabel(status, t)}
											</span>
										</div>
										{doc.rejectionReason ? (
											<p className="mt-2 text-sm text-destructive">
												{t("customerDocumentsRejectionReason")}:{" "}
												{doc.rejectionReason}
											</p>
										) : null}
										<div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
											{doc.createdAt ? (
												<span>{formatDateTime(doc.createdAt)}</span>
											) : null}
											{doc.documentImage ? (
												<a
													href={doc.documentImage}
													target="_blank"
													rel="noreferrer"
													className="font-medium text-primary underline-offset-4 hover:underline"
												>
													{t("customerDocumentsViewFile")}
												</a>
											) : null}
										</div>
									</div>
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={isBusy}
										onClick={() => void removeDocument(doc)}
									>
										{isBusy ? (
											<LoaderCircleIcon className="size-3.5 animate-spin" />
										) : (
											<Trash2Icon className="size-3.5" />
										)}
										{t("customerDocumentsDelete")}
									</Button>
								</article>
							);
						})
					)}
				</div>
			</section>

			{catalog.length > 0 ? (
				<section className="mt-9 rounded-xl border border-border bg-white p-4 sm:p-5">
					<h2 className="text-lg font-semibold text-foreground">
						{t("customerDocumentsSubmitHeading")}
					</h2>
					<div className="mt-4 grid gap-4 sm:grid-cols-2">
						<label className="block text-sm font-medium text-foreground">
							{t("customerDocumentsDocumentType")}
							<select
								value={docTypeId}
								onChange={(event) => setDocTypeId(event.target.value)}
								className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
								disabled={busyId !== null}
							>
								{catalog.map((doc) => (
									<option key={doc.id} value={doc.id}>
										{doc.name}
									</option>
								))}
							</select>
						</label>
						<label className="block text-sm font-medium text-foreground">
							{t("providerDocumentsChooseFile")}
							<input
								key={docInputKey}
								type="file"
								accept="image/*,.pdf"
								className="mt-2 block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-xs file:font-medium file:text-foreground"
								onChange={(event) => setDocFile(event.target.files?.[0] ?? null)}
								disabled={busyId !== null}
							/>
							<span className="mt-1 block text-xs font-normal text-muted-foreground">
								{docFile ? `${t("providerDocumentsSelectedFile")} ${docFile.name}` : t("customerDocumentsFileHint")}
							</span>
						</label>
					</div>
					<Button
						type="button"
						className="mt-4"
						disabled={busyId !== null || !docTypeId || !docFile}
						onClick={() => void submitVerification(docTypeId, docFile)}
					>
						{busyId === docTypeId ? (
							<LoaderCircleIcon className="size-4 animate-spin" />
						) : (
							<UploadIcon className="size-4" />
						)}
						{t("customerDocumentsUploadAction")}
					</Button>
				</section>
			) : null}
		</div>
	);
}
