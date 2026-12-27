import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import PersistenceNotice from "@/components/onboarding/PersistenceNotice";

const OnboardingStatus = () => {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const isNewSignupFlow = params.get("flow") === "signup";

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
      <section className="w-full max-w-xl rounded-2xl border bg-card p-6 shadow-soft sm:p-8">
        <p className="mb-2 text-sm text-muted-foreground">
          Signed in as {user?.email || "your account"}
        </p>
        <h1 className="mb-5 text-2xl font-extrabold font-display">
          We can’t check your account setup yet
        </h1>
        <PersistenceNotice
          title="Profile status is unavailable"
          children="The live Supabase profile schema and access policies have not been verified. We won’t guess whether you have selected a role or completed onboarding."
        />
        <div className="flex flex-wrap gap-3">
          {isNewSignupFlow ? (
            <Link
              to="/onboarding/role-selection"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Continue account setup
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex h-11 items-center justify-center rounded-xl border px-4 text-sm font-semibold hover:bg-muted"
            >
              Return to sign in
            </Link>
          )}
        </div>
      </section>
    </main>
  );
};

export default OnboardingStatus;
