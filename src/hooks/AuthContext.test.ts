import { describe, expect, it } from "vitest";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { mapSupabaseUser } from "./AuthContext";

const makeUser = (user_metadata: Record<string, unknown>, email?: string) =>
  ({
    id: "supabase-user-id",
    email,
    user_metadata,
  }) as SupabaseUser;

describe("mapSupabaseUser", () => {
  it.each([
    [{ display_name: "Display Name", full_name: "Full Name", name: "Name" }, "Display Name", "traveler@example.com"],
    [{ full_name: "Full Name", name: "Name" }, "Full Name", "traveler@example.com"],
    [{ name: "Name" }, "Name", "traveler@example.com"],
    [{}, "traveler", "traveler@example.com"],
    [{}, "Traveler", undefined],
  ])("maps metadata and fallback name %#", (user_metadata, name, email) => {
    const mapped = mapSupabaseUser(makeUser(user_metadata, email));

    expect(mapped).toMatchObject({
      id: "supabase-user-id",
      name,
      email: email ?? "",
    });
  });

  it("maps date of birth from user metadata", () => {
    expect(mapSupabaseUser(makeUser({ dob: "1998-06-15" })).dob).toBe("1998-06-15");
  });
});
