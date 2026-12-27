import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Login from "./Login";

const authMocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithOAuth: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: authMocks },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const confirmedUser = {
  id: "user-1",
  email: "new@example.com",
  user_metadata: { display_name: "New user" },
};

const renderLogin = () =>
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/onboarding/role-selection" element={<p>Role selection destination</p>} />
        <Route path="/onboarding/status" element={<p>Unknown profile status</p>} />
      </Routes>
    </MemoryRouter>,
  );

const fillSignupForm = () => {
  fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
  fireEvent.change(screen.getByPlaceholderText("Your name"), {
    target: { value: "New user" },
  });
  fireEvent.change(screen.getByPlaceholderText("you@email.com"), {
    target: { value: "new@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText("••••••••"), {
    target: { value: "secure-password" },
  });
};

describe("Login registration and redirects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends confirmation emails to the frontend callback and shows confirmation guidance", async () => {
    authMocks.signUp.mockResolvedValue({
      data: { session: null, user: confirmedUser },
      error: null,
    });
    renderLogin();
    fillSignupForm();

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Confirm your email to continue")).toBeInTheDocument();
    expect(screen.getByText(/Open it to return to Trippnity/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(authMocks.signUp).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.objectContaining({
            emailRedirectTo: `${window.location.origin}/auth/callback?flow=signup`,
          }),
        }),
      ),
    );
    expect(screen.queryByText("Role selection destination")).not.toBeInTheDocument();
  });

  it("sends immediately authenticated registrations to role selection", async () => {
    authMocks.signUp.mockResolvedValue({
      data: { session: { user: confirmedUser }, user: confirmedUser },
      error: null,
    });
    renderLogin();
    fillSignupForm();

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Role selection destination")).toBeInTheDocument();
  });

  it("keeps existing login fail-closed when profile state is unavailable", async () => {
    authMocks.signInWithPassword.mockResolvedValue({
      data: { session: { user: confirmedUser } },
      error: null,
    });
    renderLogin();
    fireEvent.change(screen.getByPlaceholderText("you@email.com"), {
      target: { value: "existing@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••••••"), {
      target: { value: "secure-password" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Unknown profile status")).toBeInTheDocument();
  });

  it("preserves the Google OAuth redirect flow", async () => {
    authMocks.signInWithOAuth.mockResolvedValue({ error: null });
    renderLogin();

    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    await waitFor(() =>
      expect(authMocks.signInWithOAuth).toHaveBeenCalledWith({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/onboarding/status` },
      }),
    );
  });
});
