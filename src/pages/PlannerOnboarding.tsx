import { useState, type FormEvent } from "react";
import OnboardingLayout from "@/components/onboarding/OnboardingLayout";
import PersistenceNotice from "@/components/onboarding/PersistenceNotice";
import {
  ChoiceGroup,
  TextField,
} from "@/components/onboarding/OnboardingFields";
import { useAuth } from "@/hooks/useAuth";
import {
  PLANNER_CATEGORIES,
  plannerOnboardingSchema,
  type PlannerOnboardingValues,
  validationErrors,
} from "@/lib/onboardingSchemas";

const PlannerOnboarding = () => {
  const { user } = useAuth();
  const [values, setValues] = useState<PlannerOnboardingValues>({
    fullName: user?.name ?? "",
    businessName: "",
    phone: "",
    email: user?.email ?? "",
    city: "",
    state: "",
    description: "",
    yearsExperience: "",
    categories: [],
    websiteOrSocial: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState("");

  const update = <K extends keyof PlannerOnboardingValues>(
    key: K,
    value: PlannerOnboardingValues[K],
  ) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    setSaveError("");
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = plannerOnboardingSchema.safeParse(values);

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
      steps={["Account type", "Business profile", "Ready"]}
      title="Tell us about your travel business"
      description="Share the details travellers need to learn about your experiences."
    >
      <PersistenceNotice />

      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="planner-full-name"
            label="Full name"
            value={values.fullName}
            onChange={(value) => update("fullName", value)}
            error={errors.fullName}
            required
            autoComplete="name"
          />
          <TextField
            id="planner-business-name"
            label="Business / Agency name"
            value={values.businessName}
            onChange={(value) => update("businessName", value)}
            error={errors.businessName}
            required
            autoComplete="organization"
          />
          <TextField
            id="planner-phone"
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
            id="planner-email"
            label="Authenticated email"
            value={values.email}
            onChange={(value) => update("email", value)}
            error={errors.email}
            required
            type="email"
            autoComplete="email"
            readOnly
          />
          <TextField
            id="planner-city"
            label="City"
            value={values.city}
            onChange={(value) => update("city", value)}
            error={errors.city}
            required
            autoComplete="address-level2"
          />
          <TextField
            id="planner-state"
            label="State"
            value={values.state}
            onChange={(value) => update("state", value)}
            error={errors.state}
            required
            autoComplete="address-level1"
          />
          <TextField
            id="planner-years-experience"
            label="Years of experience (optional)"
            value={values.yearsExperience}
            onChange={(value) => update("yearsExperience", value)}
            error={errors.yearsExperience}
            type="number"
            inputMode="numeric"
            min="0"
          />
          <TextField
            id="planner-website"
            label="Website / Social links (optional)"
            value={values.websiteOrSocial}
            onChange={(value) => update("websiteOrSocial", value)}
            error={errors.websiteOrSocial}
            placeholder="https:// or @handle"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="planner-description" className="block text-sm font-semibold">
            Business description <span aria-hidden="true" className="text-destructive">*</span>
          </label>
          <textarea
            id="planner-description"
            value={values.description}
            onChange={(event) => update("description", event.target.value)}
            rows={5}
            required
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? "planner-description-error" : undefined}
            className="w-full rounded-xl border bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="Describe your company and the experiences you create."
          />
          {errors.description && (
            <p id="planner-description-error" className="text-xs font-medium text-destructive">
              {errors.description}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="planner-logo" className="block text-sm font-semibold">
            Profile picture / Business logo (optional)
          </label>
          <input
            id="planner-logo"
            type="file"
            accept="image/*"
            disabled
            aria-describedby="planner-logo-help"
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2"
          />
          <p id="planner-logo-help" className="text-xs text-muted-foreground">
            Uploads are unavailable until the existing Supabase Storage bucket and policies are verified.
          </p>
        </div>

        <ChoiceGroup
          name="planner-categories"
          label="Travel categories"
          options={PLANNER_CATEGORIES}
          selected={values.categories}
          onChange={(selected) =>
            update("categories", selected as PlannerOnboardingValues["categories"])
          }
          error={errors.categories}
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
          Submit planner profile
        </button>
      </form>
    </OnboardingLayout>
  );
};

export default PlannerOnboarding;
