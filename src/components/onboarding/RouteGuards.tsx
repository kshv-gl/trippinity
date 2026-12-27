import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  getRoleRouteRedirect,
  type AccountRole,
  type OnboardingProfile,
  type RoleRouteKind,
} from "@/lib/onboarding";
import PersistenceNotice from "./PersistenceNotice";

interface AuthenticatedRouteProps {
  children: ReactNode;
}

export const AuthenticatedRoute = ({ children }: AuthenticatedRouteProps) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status">
        <LoaderCircle className="h-6 w-6 animate-spin text-primary" aria-label="Checking session" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  return <>{children}</>;
};

interface RoleProtectedRouteProps {
  children: ReactNode;
  profile: OnboardingProfile;
  role: AccountRole;
  routeKind: RoleRouteKind;
}

export const RoleProtectedRoute = ({
  children,
  profile,
  role,
  routeKind,
}: RoleProtectedRouteProps) => {
  const redirect = getRoleRouteRedirect(profile, role, routeKind);

  if (redirect) {
    if (redirect === "/onboarding/status") {
      return (
        <main className="mx-auto flex min-h-screen max-w-2xl items-center px-4 py-10">
          <PersistenceNotice
            title="We can’t verify your account setup yet"
            children="The profile schema and access policies need to be confirmed before role-specific pages can be opened safely."
          />
        </main>
      );
    }

    return <Navigate to={redirect} replace />;
  }

  return <>{children}</>;
};
