"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
	BellIcon,
	ChevronRightIcon,
	ClipboardListIcon,
	FileTextIcon,
	HeartIcon,
	HistoryIcon,
	KeyRoundIcon,
	LogOutIcon,
	MailIcon,
	MapPinIcon,
	MessagesSquareIcon,
	TagIcon,
	Trash2Icon,
	WalletIcon,
} from "lucide-react";

import { LocaleThemeToggle } from "@/components/app/locale-theme-toggle";
import { AccountRoleSwitcher } from "@/components/app/account-role-switcher";
import { RecurringBadge } from "@/components/recurring/recurring-badge";
import { NotificationPermissionControl } from "@/components/push/notification-permission-control";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { isBackendMode } from "@/lib/env";
import { clearGuestBrowse } from "@/lib/guest";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { deleteCustomerAccount } from "@/services/auth";
import {
	bookingCurrentPeriodEnd,
	formatAmount,
	formatDateTime,
} from "@/services/bookings/types";
import { isRecurringBookingTerminal } from "@/lib/recurring";
import { useAuth } from "@/store/useAuth";
import { useCachedBookings } from "@/store/useCustomerCache";

function MenuLink({
	href,
	icon: Icon,
	label,
	trailing,
}: {
	href: string;
	icon: React.ComponentType<{ className?: string }>;
	label: string;
	trailing?: React.ReactNode;
}) {
	return (
		<Link
			href={href}
			className="flex min-h-12 items-center gap-3 px-4 py-3.5 transition-colors [-webkit-tap-highlight-color:transparent] hover:bg-muted/40 active:bg-muted/70"
		>
			<Icon className="size-[22px] shrink-0 text-foreground" />
			<span className="min-w-0 flex-1 text-sm">{label}</span>
			{trailing}
			<ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
		</Link>
	);
}

export default function CustomerProfilePage() {
	const { t, te } = useLocale();
	const { user, logout } = useAuth();
	const [isDeleteOpen, setIsDeleteOpen] = useState(false);
	const [isDeleting, setIsDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	const customer = user?.customer;
	const wallet = customer?.walletAmount ?? "0";
	const { data: bookings, loading: bookingsLoading } = useCachedBookings(
		user?.id ?? "",
	);
	const subscriptions = useMemo(() => {
		return bookings
			.filter((b) => {
				if (isRecurringBookingTerminal(b.status)) return false;
				return (
					b.service?.pricingType === "RECURRING" ||
					Boolean(b.currentPeriodEnd || b.nextCycleDue)
				);
			})
			.sort(
				(a, b) =>
					Number(b.nextCycleDue) - Number(a.nextCycleDue) ||
					(bookingCurrentPeriodEnd(a) ?? "").localeCompare(
						bookingCurrentPeriodEnd(b) ?? "",
					),
			)
			.slice(0, 5);
	}, [bookings]);

	function onLogout() {
		clearGuestBrowse();
		logout();
	}

	async function onConfirmDeleteAccount() {
		if (isDeleting) return;
		if (!isBackendMode()) {
			setIsDeleteOpen(false);
			window.alert(
				t("deleteAccountContactSupport", {
					email: "support@zemenservice.com",
				}),
			);
			clearGuestBrowse();
			logout();
			return;
		}
		setIsDeleting(true);
		setDeleteError(null);
		const res = await deleteCustomerAccount();
		setIsDeleting(false);
		if (res.error) {
			setDeleteError(te(res.error));
			return;
		}
		setIsDeleteOpen(false);
		clearGuestBrowse();
		logout();
	}

	if (!user) {
		return (
			<div className="px-4 pt-4 md:px-6 md:pt-8">
				<h1 className="text-xl font-semibold tracking-tight md:text-[1.65rem]">
					{t("guestProfileTitle")}
				</h1>
				<p className="mt-3 text-sm text-muted-foreground">
					{t("guestProfileBody")}
				</p>
				<Link
					href="/login?mode=service"
					className={cn(buttonVariants(), "mt-8 w-full")}
				>
					{t("guestSignInCta")}
				</Link>
			</div>
		);
	}

	return (
		<div className="px-4 pt-4 md:px-6 md:pt-8">
			<div className="flex items-start justify-between gap-3">
				<h1 className="text-xl font-semibold tracking-tight md:text-[1.65rem]">
					{t("profileMyProfile")}
				</h1>
				<LocaleThemeToggle />
			</div>

			<div className="mt-8 flex flex-col items-center text-center">
				<UserAvatar
					src={customer?.profileImage}
					name={user?.name}
					size="lg"
					className="size-20 text-xl"
				/>
				<p className="mt-3 text-base font-semibold">
					{customer?.fullName || user?.name}
				</p>
				<p className="mt-0.5 text-sm text-muted-foreground">
					{customer?.email || user?.email}
				</p>
				{customer?.phone ? (
					<p className="mt-0.5 text-sm text-muted-foreground">
						{customer.phone}
					</p>
				) : null}
			</div>

			<AccountRoleSwitcher targetMode="provider" />

			<section className="mt-8">
				<h2 className="mb-3 text-sm font-semibold">{t("profileService")}</h2>
				<div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5">
					<MenuLink
						href="/service/wallet"
						icon={WalletIcon}
						label={t("profileWalletBalance")}
						trailing={
							<span className="mr-1 text-sm font-medium text-primary">
								{formatAmount(wallet)}
							</span>
						}
					/>
					<div className="mx-4 border-t border-border/60" />
					<MenuLink
						href="/service/wallet"
						icon={HistoryIcon}
						label={t("profileWalletHistory")}
					/>
					<div className="mx-4 border-t border-border/60" />
					<MenuLink
						href="/service/requests"
						icon={ClipboardListIcon}
						label={t("requestsTitle")}
					/>
					<div className="mx-4 border-t border-border/60" />
					<MenuLink
						href="/service/addresses"
						icon={MapPinIcon}
						label={t("profileAddresses")}
					/>
					<div className="mx-4 border-t border-border/60" />
					<MenuLink
						href="/service/favorites"
						icon={HeartIcon}
						label={t("profileFavorites")}
					/>
					<div className="mx-4 border-t border-border/60" />
					<MenuLink
						href="/service/offers"
						icon={TagIcon}
						label={t("profileOffers")}
					/>
					<div className="mx-4 border-t border-border/60" />
					<MenuLink
						href="/service/documents"
						icon={FileTextIcon}
						label={t("customerDocumentsTitle")}
					/>
				</div>
			</section>

			<section className="mt-6">
				<h2 className="mb-3 text-sm font-semibold">
					{t("profileSubscriptions")}
				</h2>
				<div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5">
					{bookingsLoading && subscriptions.length === 0 ? (
						<p className="px-4 py-6 text-center text-sm text-muted-foreground">
							{t("commonLoading")}
						</p>
					) : subscriptions.length === 0 ? (
						<p className="px-4 py-6 text-center text-sm text-muted-foreground">
							{t("profileSubscriptionsEmpty")}
						</p>
					) : (
						subscriptions.map((b, i) => (
							<div key={b.id}>
								{i > 0 ? (
									<div className="mx-4 border-t border-border/60" />
								) : null}
								<MenuLink
									href={`/service/bookings/${b.id}`}
									icon={ClipboardListIcon}
									label={
										b.service?.serviceName ||
										t("profileSubscriptionService")
									}
									trailing={
										<div className="mr-1 flex flex-col items-end gap-1 text-right">
											<RecurringBadge
												interval={b.service?.billingInterval}
												count={b.service?.billingIntervalCount}
											/>
											<span className="text-[11px] text-muted-foreground">
												{t("profileSubscriptionNextPayment")}:{" "}
												{b.nextCycleDue
													? t("profileSubscriptionDueNow")
													: formatDateTime(bookingCurrentPeriodEnd(b))}
											</span>
										</div>
									}
								/>
							</div>
						))
					)}
				</div>
			</section>

			<section className="mt-6">
				<h2 className="mb-3 text-sm font-semibold">{t("profileMessages")}</h2>
				<div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5">
					<MenuLink
						href="/service/inbox"
						icon={MessagesSquareIcon}
						label={t("profileInbox")}
					/>
					<div className="mx-4 border-t border-border/60" />
					<MenuLink
						href="/service/notifications"
						icon={BellIcon}
						label={t("notificationsTitle")}
					/>
					<div className="mx-4 border-t border-border/60" />
					<NotificationPermissionControl />
				</div>
			</section>

			<section className="mt-6">
				<h2 className="mb-3 text-sm font-semibold">{t("profileAppSettings")}</h2>
				<div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5">
					<MenuLink
						href="/service/profile/password"
						icon={KeyRoundIcon}
						label={t("profileChangePassword")}
					/>
					<div className="mx-4 border-t border-border/60" />
					<MenuLink
						href="/service/contact"
						icon={MailIcon}
						label={t("contactUs")}
					/>
				</div>
			</section>

			<div className="mt-6 flex justify-center gap-4 text-xs text-muted-foreground">
				<Link href="/legal/privacy" className="hover:text-primary">
					{t("legalPrivacy")}
				</Link>
				<Link href="/legal/terms" className="hover:text-primary">
					{t("legalTerms")}
				</Link>
				<Link href="/about" className="hover:text-primary">
					{t("legalAbout")}
				</Link>
			</div>

			<Button
				variant="outline"
				className="mt-8 w-full gap-2 text-destructive"
				onClick={onLogout}
			>
				<LogOutIcon className="size-4" />
				{t("signOut")}
			</Button>
			<Button
				variant="ghost"
				className="mt-2 w-full gap-2 text-destructive"
				onClick={() => {
					setDeleteError(null);
					setIsDeleteOpen(true);
				}}
			>
				<Trash2Icon className="size-4" />
				{t("deleteAccount")}
			</Button>

			<AlertDialog
				open={isDeleteOpen}
				onOpenChange={(open) => {
					if (!isDeleting) {
						setIsDeleteOpen(open);
						if (!open) setDeleteError(null);
					}
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t("deleteAccount")}</AlertDialogTitle>
						<AlertDialogDescription>
							{isBackendMode()
								? t("deleteAccountDescription")
								: t("deleteAccountConfirm")}
						</AlertDialogDescription>
					</AlertDialogHeader>
					{deleteError ? (
						<p className="text-sm text-destructive" role="alert">
							{deleteError}
						</p>
					) : null}
					<AlertDialogFooter>
						<AlertDialogCancel disabled={isDeleting}>
							{t("commonCancel")}
						</AlertDialogCancel>
						<AlertDialogAction
							variant="destructive"
							disabled={isDeleting}
							onClick={() => void onConfirmDeleteAccount()}
						>
							{t("deleteAccount")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
