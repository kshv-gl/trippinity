export const ACCOUNT_ROLES = ["traveller", "operator"] as const;

export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export type OnboardingProfile =
  | { status: "unavailable" }
  | {
      status: "ready";
      role: AccountRole | null;
      onboardingCompleted: boolean;
    };

export type RoleRouteKind = "onboarding" | "dashboard";

const onboardingPaths: Record<AccountRole, string> = {
  traveller: "/onboarding/consumer",
  operator: "/onboarding/planner",
};

const dashboardPaths: Record<AccountRole, string> = {
  traveller: "/consumer/dashboard",
  operator: "/planner/dashboard",
};

export function getPostAuthPath(profile: OnboardingProfile): string {
  if (profile.status === "unavailable") {
    return "/onboarding/status";
  }

  if (!profile.role) {
    return "/onboarding/role-selection";
  }

  if (!profile.onboardingCompleted) {
    return onboardingPaths[profile.role];
  }

  return dashboardPaths[profile.role];
}

export function getRegistrationPath(nextPath: string): string {
  return nextPath.startsWith("/.lovable/oauth/consent")
    ? nextPath
    : "/onboarding/role-selection";
}

export function getEmailConfirmationRedirectPath(nextPath: string): string {
  const callbackParams = new URLSearchParams({ flow: "signup" });
  if (nextPath.startsWith("/.lovable/oauth/consent")) {
    callbackParams.set("next", nextPath);
  }
  return `/auth/callback?${callbackParams.toString()}`;
}

export function getLoginPath(profile: OnboardingProfile, nextPath: string): string {
  return nextPath !== "/" ? nextPath : getPostAuthPath(profile);
}

export function getOAuthReturnPath(profile: OnboardingProfile, nextPath: string): string {
  return nextPath !== "/" ? nextPath : getPostAuthPath(profile);
}

export function getRoleRouteRedirect(
  profile: OnboardingProfile,
  role: AccountRole,
  routeKind: RoleRouteKind,
): string | null {
  if (profile.status === "unavailable") {
    return "/onboarding/status";
  }

  if (!profile.role) {
    return "/onboarding/role-selection";
  }

  if (profile.role !== role) {
    return getPostAuthPath(profile);
  }

  if (routeKind === "dashboard" && !profile.onboardingCompleted) {
    return onboardingPaths[role];
  }

  if (routeKind === "onboarding" && profile.onboardingCompleted) {
    return dashboardPaths[role];
  }

  return null;
}

export function roleLabel(role: AccountRole): string {
  return role === "traveller" ? "Traveller" : "Travel Planner";
}
