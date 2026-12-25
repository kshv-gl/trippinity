import { describe, expect, it } from "vitest";
import {
  getEmailConfirmationRedirectPath,
  getLoginPath,
  getOAuthReturnPath,
  getPostAuthPath,
  getRegistrationPath,
  getRoleRouteRedirect,
  type OnboardingProfile,
} from "./onboarding";

describe("getPostAuthPath", () => {
  it("does not guess when profile status is unavailable", () => {
    expect(getPostAuthPath({ status: "unavailable" })).toBe("/onboarding/status");
  });

  it("sends users without a role to role selection", () => {
    expect(
      getPostAuthPath({ status: "ready", role: null, onboardingCompleted: false }),
    ).toBe("/onboarding/role-selection");
  });

  it("resumes incomplete onboarding for the selected role", () => {
    expect(
      getPostAuthPath({ status: "ready", role: "traveller", onboardingCompleted: false }),
    ).toBe("/onboarding/consumer");
    expect(
      getPostAuthPath({ status: "ready", role: "operator", onboardingCompleted: false }),
    ).toBe("/onboarding/planner");
  });

  it("sends completed users to their role dashboard", () => {
    expect(
      getPostAuthPath({ status: "ready", role: "traveller", onboardingCompleted: true }),
    ).toBe("/consumer/dashboard");
    expect(
      getPostAuthPath({ status: "ready", role: "operator", onboardingCompleted: true }),
    ).toBe("/planner/dashboard");
  });
});

describe("authentication landing paths", () => {
  it("sends new registrations to role selection except OAuth consent", () => {
    expect(getRegistrationPath("/")).toBe("/onboarding/role-selection");
    expect(getRegistrationPath("/profile")).toBe("/onboarding/role-selection");
    expect(getRegistrationPath("/.lovable/oauth/consent?authorization_id=abc")).toBe(
      "/.lovable/oauth/consent?authorization_id=abc",
    );
  });

  it("uses the frontend auth callback for email confirmation", () => {
    expect(getEmailConfirmationRedirectPath("/")).toBe("/auth/callback?flow=signup");
    expect(getEmailConfirmationRedirectPath("/profile")).toBe("/auth/callback?flow=signup");
    expect(
      getEmailConfirmationRedirectPath("/.lovable/oauth/consent?authorization_id=abc"),
    ).toBe(
      "/auth/callback?flow=signup&next=%2F.lovable%2Foauth%2Fconsent%3Fauthorization_id%3Dabc",
    );
  });

  it("uses explicit safe next paths and avoids a root default for unknown profiles", () => {
    expect(getLoginPath({ status: "unavailable" }, "/profile")).toBe("/profile");
    expect(getLoginPath({ status: "unavailable" }, "/")).toBe("/onboarding/status");
    expect(getOAuthReturnPath({ status: "unavailable" }, "/")).toBe("/onboarding/status");
  });
});

describe("getRoleRouteRedirect", () => {
  const completedTraveller: OnboardingProfile = {
    status: "ready",
    role: "traveller",
    onboardingCompleted: true,
  };

  it("blocks role-specific routes while profile state is unavailable", () => {
    expect(getRoleRouteRedirect({ status: "unavailable" }, "operator", "dashboard")).toBe(
      "/onboarding/status",
    );
  });

  it("redirects the wrong role to its own account destination", () => {
    expect(getRoleRouteRedirect(completedTraveller, "operator", "dashboard")).toBe(
      "/consumer/dashboard",
    );
  });

  it("redirects incomplete users away from dashboards", () => {
    expect(
      getRoleRouteRedirect(
        { status: "ready", role: "operator", onboardingCompleted: false },
        "operator",
        "dashboard",
      ),
    ).toBe("/onboarding/planner");
  });

  it("sends completed users away from onboarding", () => {
    expect(getRoleRouteRedirect(completedTraveller, "traveller", "onboarding")).toBe(
      "/consumer/dashboard",
    );
  });

  it("allows the expected role and completion state", () => {
    expect(getRoleRouteRedirect(completedTraveller, "traveller", "dashboard")).toBeNull();
    expect(
      getRoleRouteRedirect(
        { status: "ready", role: "operator", onboardingCompleted: false },
        "operator",
        "onboarding",
      ),
    ).toBeNull();
  });
});
