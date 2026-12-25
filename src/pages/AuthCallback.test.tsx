import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AuthCallback from "./AuthCallback";

const authState = vi.hoisted(() => ({
  value: {
    user: null as { id: string; name: string; email: string } | null,
    isLoading: false,
    authError: null as string | null,
  },
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => authState.value,
}));

const renderCallback = (entry: string) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/onboarding/role-selection" element={<p>Role selection</p>} />
        <Route path="/login" element={<p>Sign-in page</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("AuthCallback", () => {
  beforeEach(() => {
    authState.value = { user: null, isLoading: false, authError: null };
  });

  it("waits for the confirmed session and redirects signups to role selection", async () => {
    authState.value = {
      user: { id: "user-1", name: "New user", email: "new@example.com" },
      isLoading: false,
      authError: null,
    };

    renderCallback("/auth/callback?flow=signup&code=confirmation-code");

    expect(await screen.findByText("Role selection")).toBeInTheDocument();
  });

  it("does not route an unconfirmed or failed callback into onboarding", () => {
    renderCallback("/auth/callback?flow=signup&error=access_denied");

    expect(screen.getByRole("alert")).toHaveTextContent(/could not be verified/i);
    expect(screen.getByRole("link", { name: "Return to sign in" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("fails closed when the callback has no authenticated session", () => {
    renderCallback("/auth/callback?flow=signup&code=confirmation-code");

    expect(screen.getByRole("alert")).toHaveTextContent(/could not be verified/i);
    expect(screen.queryByText("Role selection")).not.toBeInTheDocument();
  });
});
