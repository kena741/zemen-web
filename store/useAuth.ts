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
			const result = await dispatch(switchAuthMode(nextMode));
			if (switchAuthMode.fulfilled.match(result)) {
				router.replace(homePathForMode(nextMode));
				return;
			}
			// Only a missing account on the other side needs a fresh sign-in.
			if (
				result.payload !== "authErrorNoProviderAccount" &&
				result.payload !== "authErrorNoCustomerAccount"
			) {
				throw new Error(result.payload ?? "Account switch failed");
			}
			await dispatch(logoutUser()).unwrap();
			try {
				window.localStorage.removeItem("zemen_remember_login");
			} catch (error) {
				console.error("Could not clear remembered login before account switch", error);
			}
			dispatch(setAppMode(nextMode));
			router.replace("/login");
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
