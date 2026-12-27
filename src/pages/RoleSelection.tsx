import { useState } from "react";
import { CheckCircle2, Compass, BriefcaseBusiness } from "lucide-react";
import OnboardingLayout from "@/components/onboarding/OnboardingLayout";
import PersistenceNotice from "@/components/onboarding/PersistenceNotice";
import { roleLabel, type AccountRole } from "@/lib/onboarding";

const roleOptions: {
  role: AccountRole;
  title: string;
  description: string;
  button: string;
  Icon: typeof Compass;
}[] = [
  {
    role: "traveller",
    title: "I’m a Traveller",
    description:
      "Discover destinations, explore curated trips, connect with travel planners and book your next adventure.",
    button: "Continue as Traveller",
    Icon: Compass,
  },
  {
    role: "operator",
    title: "I’m a Travel Planner",
    description:
      "Create and manage travel experiences, publish trips, connect with travellers and grow your travel business.",
    button: "Continue as Planner",
    Icon: BriefcaseBusiness,
  },
];

const RoleSelection = () => {
  const [selectedRole, setSelectedRole] = useState<AccountRole | null>(null);
  const [error, setError] = useState("");

  const continueWithRole = (role: AccountRole) => {
    if (!selectedRole) {
      setError("Select an account type before continuing.");
      return;
    }

    if (selectedRole !== role) {
      setSelectedRole(role);
      setError("Select this account type, then continue again.");
      return;
    }

    setError(
      `${roleLabel(role)} was not saved. Profile persistence is unavailable until the live Supabase schema and access policies are verified.`,
    );
  };

  return (
    <OnboardingLayout
      currentStep={1}
      steps={["Account type", "Profile details", "Ready"]}
      title="How would you like to use Trippnity?"
      description="Choose one primary account type. You can’t switch roles in this version."
    >
      <PersistenceNotice
        title="Role selection cannot be saved yet"
        children="The live account-type values and profile security policies have not been verified. Your selection stays on this page and is not stored in localStorage or the database."
      />

      <fieldset>
        <legend className="sr-only">Choose your primary account type</legend>
        <div className="grid gap-4 md:grid-cols-2">
          {roleOptions.map(({ role, title, description, button, Icon }) => {
            const selected = selectedRole === role;

            return (
              <article
                key={role}
                className={`flex flex-col rounded-2xl border p-5 transition-colors ${
                  selected ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "bg-background"
                }`}
              >
                <label
                  htmlFor={`role-${role}`}
                  className="flex flex-1 cursor-pointer flex-col"
                >
                  <input
                    id={`role-${role}`}
                    type="radio"
                    name="account-role"
                    value={role}
                    checked={selected}
                    onChange={() => {
                      setSelectedRole(role);
                      setError("");
                    }}
                    className="sr-only"
                  />
                  <span
                    className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl ${
                      selected ? "bg-primary text-primary-foreground" : "bg-muted text-primary"
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="flex items-center gap-2 font-display text-lg font-bold">
                    {title}
                    {selected && (
                      <CheckCircle2 className="h-5 w-5 text-primary" aria-label="Selected" />
                    )}
                  </span>
                  <span className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </span>
                </label>
                <button
                  type="button"
                  disabled={selectedRole !== role}
                  onClick={() => continueWithRole(role)}
                  className="mt-5 h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {button}
                </button>
              </article>
            );
          })}
        </div>
      </fieldset>

      {error && (
        <p className="mt-4 text-sm font-medium text-destructive" role="alert">
          {error}
        </p>
      )}
    </OnboardingLayout>
  );
};

export default RoleSelection;
