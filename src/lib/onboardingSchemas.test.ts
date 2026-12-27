import { describe, expect, it } from "vitest";
import {
  consumerOnboardingSchema,
  plannerOnboardingSchema,
} from "./onboardingSchemas";

const validConsumer = {
  fullName: "Asha Traveler",
  phone: "9876543210",
  dateOfBirth: "",
  gender: "",
  city: "Pune",
  state: "Maharashtra",
  interests: ["Adventure"],
  travelStyles: ["Comfort"],
};

const validPlanner = {
  fullName: "Asha Planner",
  businessName: "Mountain Journeys",
  phone: "9876543210",
  email: "asha@example.com",
  city: "Pune",
  state: "Maharashtra",
  description: "We create small-group hiking and cultural experiences.",
  yearsExperience: "0",
  categories: ["Trekking and hiking"],
  websiteOrSocial: "",
};

describe("consumerOnboardingSchema", () => {
  it("accepts valid details and optional date/gender", () => {
    expect(consumerOnboardingSchema.safeParse(validConsumer).success).toBe(true);
  });

  it("requires a valid Indian phone and at least one interest and travel style", () => {
    expect(
      consumerOnboardingSchema.safeParse({
        ...validConsumer,
        phone: "123",
        interests: [],
        travelStyles: [],
      }).success,
    ).toBe(false);
  });
});

describe("plannerOnboardingSchema", () => {
  it("accepts valid planner details", () => {
    expect(plannerOnboardingSchema.safeParse(validPlanner).success).toBe(true);
  });

  it("rejects invalid email, negative experience, and empty categories", () => {
    expect(
      plannerOnboardingSchema.safeParse({
        ...validPlanner,
        email: "not-an-email",
        yearsExperience: "-1",
        categories: [],
      }).success,
    ).toBe(false);
  });

  it("allows omitted years of experience", () => {
    expect(
      plannerOnboardingSchema.safeParse({ ...validPlanner, yearsExperience: "" }).success,
    ).toBe(true);
  });
});
