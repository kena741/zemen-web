"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

import {
	APP_MODE_LABEL,
	homePathForMode,
	type AppMode,
} from "@/lib/brand";
import {
	clearAuthError,
	loginWithCredentials,
	logoutUser,
	selectAuthError,
	selectAuthLoading,
	selectAuthLoginPending,
	selectAuthMode,
	selectAuthUser,
	patchAuthUser,
	setAppMode,
	switchAuthMode,
} from "./authSlice";
import { useAppDispatch, useAppSelector } from "./hooks";

export function useAuth() {
	const dispatch = useAppDispatch();
	const router = useRouter();
	const user = useAppSelector(selectAuthUser);
	const mode = useAppSelector(selectAuthMode);
	const loading = useAppSelector(selectAuthLoading);
	const loginPending = useAppSelector(selectAuthLoginPending);
	const error = useAppSelector(selectAuthError);

	const setMode = useCallback(
		(next: AppMode) => {
			dispatch(setAppMode(next));
		},
		[dispatch],
	);

	const clearError = useCallback(() => {
		dispatch(clearAuthError());
	}, [dispatch]);

	const login = useCallback(
		async (
			identifier: string,
			password: string,
			loginMode?: AppMode,
		): Promise<boolean> => {
			dispatch(clearAuthError());
			const result = await dispatch(
				loginWithCredentials({
					identifier,
					password,
					mode: loginMode ?? mode,
				}),
			);
			return loginWithCredentials.fulfilled.match(result);
		},
		[dispatch, mode],
	);

	const logout = useCallback(() => {
		void dispatch(logoutUser());
		router.push("/login");
	}, [dispatch, router]);

	const switchAccount = useCallback(
		async (nextMode: AppMode) => {
			if (nextMode === mode) return;
			// Flip the role and navigate at once. The other account profile loads
			// in the background, so a slow or failed call cannot block the switch
			// or send the user to the sign-in page.
			const previousMode = mode;
			dispatch(setAppMode(nextMode));
			dispatch(patchAuthUser({ mode: nextMode }));
			router.replace(homePathForMode(nextMode));
			const result = await dispatch(switchAuthMode(nextMode));
			if (!switchAuthMode.fulfilled.match(result)) {
				dispatch(setAppMode(previousMode));
				dispatch(patchAuthUser({ mode: previousMode }));
				throw new Error(result.payload ?? "Account switch failed");
			}
		},
		[dispatch, mode, router],
	);

	const homePath = homePathForMode(user?.mode ?? mode);

	return {
		user,
		mode,
		modeLabel: APP_MODE_LABEL[mode],
		setMode,
		clearError,
		login,
		logout,
		switchAccount,
		loading,
		loginPending,
		error,
		homePath,
	};
}
