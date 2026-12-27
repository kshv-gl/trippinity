import { z, type ZodIssue } from "zod";

export const TRAVEL_INTERESTS = [
  "Adventure",
  "Trekking",
  "Solo travel",
  "Group travel",
  "Luxury travel",
  "Cultural experiences",
  "Budget travel",
  "Wildlife and nature",
  "International travel",
  "Customised trips",
] as const;

export const TRAVEL_STYLES = [
  "Budget",
  "Comfort",
  "Luxury",
  "Adventure",
  "Flexible / Mixed",
] as const;

export const PLANNER_CATEGORIES = [
  "Trekking and hiking",
  "Adventure travel",
  "Group tours",
  "Cultural experiences",
  "Wildlife and nature",
  "International travel",
  "Customised trips",
] as const;

const indianPhoneSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.");

export const consumerOnboardingSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name."),
  phone: indianPhoneSchema,
  dateOfBirth: z.string(),
  gender: z.enum(["", "woman", "man", "non_binary", "prefer_not_to_say"]),
  city: z.string().trim().min(2, "Enter your city."),
  state: z.string().trim().min(2, "Enter your state."),
  interests: z.array(z.enum(TRAVEL_INTERESTS)).min(1, "Choose at least one interest."),
  travelStyles: z.array(z.enum(TRAVEL_STYLES)).min(1, "Choose at least one travel style."),
});

export const plannerOnboardingSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name."),
  businessName: z.string().trim().min(2, "Enter your business or agency name."),
  phone: indianPhoneSchema,
  email: z.string().trim().email("Enter a valid email address."),
  city: z.string().trim().min(2, "Enter your city."),
  state: z.string().trim().min(2, "Enter your state."),
  description: z.string().trim().min(20, "Add at least 20 characters about your business."),
  yearsExperience: z
    .string()
    .refine(
      (value) => value === "" || (/^\d+$/.test(value) && Number(value) >= 0),
      "Enter a non-negative whole number.",
    ),
  categories: z.array(z.enum(PLANNER_CATEGORIES)).min(1, "Choose at least one category."),
  websiteOrSocial: z.string(),
});

export type ConsumerOnboardingValues = z.infer<typeof consumerOnboardingSchema>;
export type PlannerOnboardingValues = z.infer<typeof plannerOnboardingSchema>;

export function validationErrors(issues: ZodIssue[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return errors;
}
