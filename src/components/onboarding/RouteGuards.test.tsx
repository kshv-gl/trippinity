import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthenticatedRoute } from "./RouteGuards";

const authState = vi.hoisted(() => ({
  isAuthenticated: false,
  isLoading: false,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ ...authState }),
}));

const CurrentLocation = () => {
  const location = useLocation();
  return <p>{`${location.pathname}${location.search}`}</p>;
};

describe("AuthenticatedRoute", () => {
  beforeEach(() => {
    authState.isAuthenticated = false;
    authState.isLoading = false;
  });

  it("sends unauthenticated users to login with a safe return path", () => {
    render(
      <MemoryRouter initialEntries={["/consumer/dashboard?tab=bookings"]}>
        <Routes>
          <Route
            path="/consumer/dashboard"
            element={
              <AuthenticatedRoute>
                <p>Dashboard</p>
              </AuthenticatedRoute>
            }
          />
          <Route path="/login" element={<CurrentLocation />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText(/^\/login\?/)).toHaveTextContent(
      "next=%2Fconsumer%2Fdashboard%3Ftab%3Dbookings",
    );
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
  });

  it("shows a loading state while the existing session is restored", () => {
    authState.isLoading = true;

    render(
      <MemoryRouter initialEntries={["/consumer/dashboard"]}>
        <AuthenticatedRoute>
          <p>Dashboard</p>
        </AuthenticatedRoute>
      </MemoryRouter>,
    );

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
  });
});
