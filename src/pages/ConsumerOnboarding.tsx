import { useState, type FormEvent } from "react";
import OnboardingLayout from "@/components/onboarding/OnboardingLayout";
import PersistenceNotice from "@/components/onboarding/PersistenceNotice";
import { ChoiceGroup, TextField } from "@/components/onboarding/OnboardingFields";
import { useAuth } from "@/hooks/useAuth";
import {
  consumerOnboardingSchema,
  TRAVEL_INTERESTS,
  TRAVEL_STYLES,
  type ConsumerOnboardingValues,
  validationErrors,
} from "@/lib/onboardingSchemas";

const ConsumerOnboarding = () => {
  const { user } = useAuth();
  const [values, setValues] = useState<ConsumerOnboardingValues>({
    fullName: user?.name ?? "",
    phone: "",
    dateOfBirth: "",
    gender: "",
    city: "",
    state: "",
    interests: [],
    travelStyles: [],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState("");

  const update = <K extends keyof ConsumerOnboardingValues>(
    key: K,
    value: ConsumerOnboardingValues[K],
  ) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    setSaveError("");
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = consumerOnboardingSchema.safeParse(values);

    if (!result.success) {
      setErrors(validationErrors(result.error.issues));
      setSaveError("");
      return;
    }

    setErrors({});
    setSaveError(
      "Your details passed validation but were not saved. Profile persistence is blocked until the live database schema and RLS policies are confirmed.",
    );
  };

  return (
    <OnboardingLayout
      currentStep={2}
      steps={["Account type", "Traveller profile", "Ready"]}
      title="Tell us about your travels"
      description="Your preferences help us make trip discovery more relevant."
    >
      <PersistenceNotice />

      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="consumer-full-name"
            label="Full name"
            value={values.fullName}
            onChange={(value) => update("fullName", value)}
            error={errors.fullName}
            required
            autoComplete="name"
          />
          <TextField
            id="consumer-phone"
            label="Phone number"
            value={values.phone}
            onChange={(value) => update("phone", value.replace(/\D/g, "").slice(0, 10))}
            error={errors.phone}
            required
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="10-digit Indian mobile number"
          />
          <TextField
            id="consumer-city"
            label="City"
            value={values.city}
            onChange={(value) => update("city", value)}
            error={errors.city}
            required
            autoComplete="address-level2"
          />
          <TextField
            id="consumer-state"
            label="State"
            value={values.state}
            onChange={(value) => update("state", value)}
            error={errors.state}
            required
            autoComplete="address-level1"
          />
          <TextField
            id="consumer-dob"
            label="Date of birth (optional)"
            value={values.dateOfBirth}
            onChange={(value) => update("dateOfBirth", value)}
            error={errors.dateOfBirth}
            type="date"
            autoComplete="bday"
          />
          <div className="space-y-1.5">
            <label htmlFor="consumer-gender" className="block text-sm font-semibold">
              Gender (optional)
            </label>
            <select
              id="consumer-gender"
              value={values.gender}
              onChange={(event) =>
                update("gender", event.target.value as ConsumerOnboardingValues["gender"])
              }
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">Prefer not to say</option>
              <option value="woman">Woman</option>
              <option value="man">Man</option>
              <option value="non_binary">Non-binary</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="consumer-avatar" className="block text-sm font-semibold">
            Profile picture (optional)
          </label>
          <input
            id="consumer-avatar"
            type="file"
            accept="image/*"
            disabled
            aria-describedby="consumer-avatar-help"
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2"
          />
          <p id="consumer-avatar-help" className="text-xs text-muted-foreground">
            Uploads are unavailable until the existing Supabase Storage bucket and policies are verified.
          </p>
        </div>

        <ChoiceGroup
          name="consumer-interests"
          label="Travel interests"
          options={TRAVEL_INTERESTS}
          selected={values.interests}
          onChange={(selected) =>
            update("interests", selected as ConsumerOnboardingValues["interests"])
          }
          error={errors.interests}
        />
        <ChoiceGroup
          name="consumer-travel-styles"
          label="Preferred travel style"
          options={TRAVEL_STYLES}
          selected={values.travelStyles}
          onChange={(selected) =>
            update("travelStyles", selected as ConsumerOnboardingValues["travelStyles"])
          }
          error={errors.travelStyles}
        />

        {saveError && (
          <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            {saveError}
          </p>
        )}

        <button
          type="submit"
          className="h-12 w-full rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 sm:w-auto"
        >
          Save traveller profile
        </button>
      </form>
    </OnboardingLayout>
  );
};

export default ConsumerOnboarding;
