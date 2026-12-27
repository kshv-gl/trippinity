import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const callbackParams = (value: string) =>
  new URLSearchParams(value.startsWith("#") ? value.slice(1) : value);

const safeConsentTarget = (path: string | null): string | null => {
  if (!path?.startsWith("/.lovable/oauth/consent")) return null;

  try {
    const target = new URL(path, window.location.origin);
    if (target.origin !== window.location.origin || target.pathname !== "/.lovable/oauth/consent") {
      return null;
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
};

const AuthCallback = () => {
  const { user, isLoading, authError } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const search = callbackParams(location.search);
  const hash = callbackParams(location.hash);
  const flow = search.get("flow");
  const hasCallbackError =
    search.has("error") ||
    search.has("error_description") ||
    search.has("error_code") ||
    hash.has("error") ||
    hash.has("error_description") ||
    hash.has("error_code");
  const consentTarget = safeConsentTarget(search.get("next"));

  useEffect(() => {
    if (
      flow !== "signup" ||
      hasCallbackError ||
      isLoading ||
      !user ||
      authError
    ) {
      return;
    }

    if (consentTarget) {
      window.location.assign(consentTarget);
      return;
    }

    navigate("/onboarding/role-selection", { replace: true });
  }, [
    consentTarget,
    flow,
    hasCallbackError,
    isLoading,
    authError,
    navigate,
    user,
  ]);

  const callbackFailed =
    flow !== "signup" ||
    hasCallbackError ||
    (!isLoading && (!user || Boolean(authError)));

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
      <section className="w-full max-w-xl rounded-2xl border bg-card p-6 shadow-soft sm:p-8">
        <h1 className="mb-3 text-2xl font-extrabold font-display">
          {callbackFailed ? "We couldn’t confirm your email" : "Confirming your email"}
        </h1>
        {callbackFailed ? (
          <>
            <p className="mb-6 text-sm text-muted-foreground" role="alert">
              This confirmation link could not be verified or may have expired. Sign in if your
              account is already confirmed, or try signing up again.
            </p>
            <Link
              to="/login"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Return to sign in
            </Link>
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            Verifying your session before continuing to account setup.
          </p>
        )}
      </section>
    </main>
  );
};

export default AuthCallback;
