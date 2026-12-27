import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import OnboardingStatus from "./OnboardingStatus";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1", name: "User", email: "user@example.com" },
  }),
}));

const renderStatus = (entry: string) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/onboarding/status" element={<OnboardingStatus />} />
      </Routes>
    </MemoryRouter>,
  );

describe("OnboardingStatus", () => {
  it("does not guess setup is incomplete or offer trip exploration for unknown profiles", () => {
    renderStatus("/onboarding/status");

    expect(screen.getByRole("link", { name: "Return to sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /explore trips/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /start account setup/i })).not.toBeInTheDocument();
  });

  it("offers account setup only for the explicit new-signup flow", () => {
    renderStatus("/onboarding/status?flow=signup");

    expect(screen.getByRole("link", { name: "Continue account setup" })).toHaveAttribute(
      "href",
      "/onboarding/role-selection",
    );
    expect(screen.queryByRole("link", { name: /explore trips/i })).not.toBeInTheDocument();
  });
});
