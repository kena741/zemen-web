import { apiFetch } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";
import { friendlyLoginError } from "./authApi";

const VERIFY_STORAGE_BUCKET = "betegnabucket";

export async function sendSignupEmailOtp(email: string): Promise<{ error: string | null }> {
	const { error } = await getSupabase().auth.resend({
		type: "signup",
		email: email.trim().toLowerCase(),
	});
	if (error) return { error: friendlyLoginError(error.message) };
	return { error: null };
}

export async function verifySignupEmailOtp(
	email: string,
	token: string,
): Promise<{ error: string | null }> {
	const { error } = await getSupabase().auth.verifyOtp({
		type: "signup",
		email: email.trim().toLowerCase(),
		token: token.trim(),
	});
	if (error) return { error: friendlyLoginError(error.message) };
	return { error: null };
}

function publicUrlForPath(path: string): string {
	const { data } = getSupabase().storage.from(VERIFY_STORAGE_BUCKET).getPublicUrl(path);
	return data.publicUrl || path;
}

async function deleteStorageByUrl(imageUrl: string): Promise<void> {
	if (!imageUrl) return;
	const marker = `${VERIFY_STORAGE_BUCKET}/`;
	const index = imageUrl.indexOf(marker);
	if (index === -1) return;
	const path = imageUrl.slice(index + marker.length);
	if (!path) return;
	await getSupabase().storage.from(VERIFY_STORAGE_BUCKET).remove([path]);
}

export async function uploadVerifyDocument(params: {
	providerId: string;
	providerName?: string;
	providerEmail?: string;
	documentId: string;
	file: File;
	previousImageUrl?: string | null;
}): Promise<{ error: string | null }> {
	if (isBackendMode()) {
		const form = new FormData();
		form.append("file", params.file);
		try {
			const uploaded = await apiFetch<{ url?: string; publicUrl?: string }>(
					"/storage/upload",
					{
						method: "POST",
						auth: true,
						formData: form,
						query: { folder: `documentImage/${params.documentId}` },
					},
				);
			const imageUrl = uploaded.url ?? uploaded.publicUrl;
			if (!imageUrl) return { error: "Upload returned no URL" };
			await apiFetch("/providers/me/documents", {
				method: "PUT",
				auth: true,
				body: {
					documents: [
						{
							documentId: params.documentId,
							documentImage: String(imageUrl),
						},
					],
					providerName: params.providerName ?? null,
					providerEmail: params.providerEmail ?? null,
				},
			});
			if (params.previousImageUrl) {
				await apiFetch("/storage/delete", {
					method: "DELETE",
					auth: true,
					query: { url: params.previousImageUrl },
				});
			}
			return { error: null };
		} catch (e) {
			return {
				error: e instanceof Error ? e.message : "Document upload failed",
			};
		}
	}

	const supabase = getSupabase();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	const uid = user?.id;
	if (!uid) return { error: "Not signed in." };

	if (params.previousImageUrl) {
		await deleteStorageByUrl(params.previousImageUrl);
	}

	const ext = params.file.name.split(".").pop() || "jpg";
	const path = `documentImage/${params.documentId}/${uid}.${ext}`;

	const { error: uploadErr } = await supabase.storage
		.from(VERIFY_STORAGE_BUCKET)
		.upload(path, params.file, {
			upsert: true,
			cacheControl: "31536000",
		});
	if (uploadErr) return { error: uploadErr.message };

	const imageUrl = publicUrlForPath(path);

	await supabase
		.from("verify_documents")
		.delete()
		.eq("providerId", params.providerId)
		.eq("documentId", params.documentId);

	const { error: rowErr } = await supabase.from("verify_documents").upsert({
		providerId: params.providerId,
		providerName: params.providerName ?? "",
		providerEmail: params.providerEmail ?? "",
		documentId: params.documentId,
		documentImage: imageUrl,
		isVerify: null,
		createdAt: new Date().toISOString(),
	});
	if (rowErr) return { error: rowErr.message };
	return { error: null };
}

export async function saveFcmToken(params: {
	userId: string;
	mode: "provider" | "service";
	token: string;
}): Promise<void> {
	if (isBackendMode()) {
		if (params.mode === "provider") {
			await apiFetch("/providers/me", {
				method: "PUT",
				auth: true,
				body: { fcmToken: params.token },
			});
		} else {
			// No /customers/me/fcm-token route on the backend; PATCH /customers/me accepts fcmToken.
			await apiFetch("/customers/me", {
				method: "PATCH",
				auth: true,
				body: { fcmToken: params.token },
			});
		}
		return;
	}

	const supabase = getSupabase();
	const table = params.mode === "provider" ? "provider" : "customer";
	const { error } = await supabase
		.from(table)
		.update({ fcm_token: params.token })
		.eq("id", params.userId);
	if (error) throw new Error(error.message);
}
