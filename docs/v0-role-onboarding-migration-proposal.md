# v0.0.0 role and onboarding migration proposal

**Status: proposal only — not executable.** The live Supabase schema, constraints,
profile-creation trigger, RLS policies, and Storage policies have not been
independently inspected. Do not apply a migration until those are reviewed.

## Confirmed locally versus unverified

The generated frontend types currently describe:

- `profiles` with `user_id`, `account_type`, `display_name`, `email`, `phone`,
  and `avatar_url`.
- `account_type` values `traveller`, `operator`, and `both`.
- `operators` with `user_id`, `business_name`, `bio`, `phone`, `avatar_url`,
  and a boolean `verified`.
- `trips` with `operator_id` and a `trip_status` enum.

These are generated TypeScript declarations, not authoritative live database
metadata. The repository has no SQL migrations, and the live schema/RLS could
differ.

## Proposed additive approach

1. **Keep the existing identity/profile architecture.** Reuse the live
   `profiles` table and whichever profile creation mechanism already exists.
   Do not create a second profiles table or a second auth trigger.
2. **Use one primary account type for new users.** Map the UI's Traveller to
   the existing `traveller` value and Travel Planner to `operator` only after
   confirming the live enum. Do not add or remove enum labels blindly.
   Existing `both` accounts need an explicit, reviewed compatibility decision;
   do not silently rewrite them.
3. **Make role selection a one-time database operation.** Prefer a narrowly
   scoped authenticated database function/RPC that derives the user id from
   `auth.uid()`, permits only the two approved values, and updates only a
   profile with no role yet. Restrict direct user updates to role fields and
   verify the existing RLS/trigger behavior before adding this.
4. **Store onboarding data in existing domain structures.** Reuse profile
   columns for shared identity/contact data where suitable. Extend the existing
   operator/planner record for planner-specific data; use an existing consumer
   preference structure if present. Add only missing fields/tables after
   checking the live schema and constraints. Add a durable completion marker
   only if no reliable existing completion state exists.
5. **Keep planner verification server-controlled.** New planners must begin
   pending. If the live boolean `operators.verified` exists, preserve its
   meaning and data. A three-state status can be added additively only after
   deciding how existing rows map; no user-facing update policy may modify it.
6. **Enforce publishing at the database boundary.** Review current trip
   policies, then ensure inserts/updates that publish a trip require an
   authenticated owner and verified planner status. A disabled frontend button
   is not an authorization control.
7. **Reuse Storage only after policy review.** Confirm the existing bucket,
   size/type limits, and object ownership policies. Do not enable upload UI
   until users can only write/read their own permitted objects.

## Required pre-migration checks

- Compare live table columns, enum values, primary/unique/foreign-key/check
  constraints, and nullability with the generated types.
- Inspect all profile/identity triggers and their function definitions; identify
  how a profile is created and whether it is already idempotent.
- Inspect RLS policies on profiles, operators, trips, and Storage objects.
- Identify existing `both` accounts and choose a non-destructive compatibility
  plan before enforcing single-role behavior.
- Confirm which existing profile fields are required by the live schema and
  whether related records may be absent.
- Test the migration against a schema snapshot and verify that no existing
  profile, operator, trip, or verification data is dropped or silently changed.

## Rollout

1. Obtain and review the authoritative schema and policy query results.
2. Write a timestamped additive migration in `supabase/migrations/`.
3. Add database tests or repeatable SQL assertions for role immutability,
   ownership RLS, pending verification, and unverified trip publishing.
4. Apply to a non-production project and verify old and new users.
5. Update generated Supabase types from the confirmed schema.
6. Implement the frontend repository/RPC calls and only then enable onboarding
   completion redirects and dashboard access.

## Email confirmation callback setup

The frontend sends signup confirmation links to the current origin's
`/auth/callback?flow=signup` route. Keep that route in Supabase Auth's allowed
redirect URLs for each environment, and verify the deployed SPA serves
`index.html` for the callback path. The frontend callback waits for the
Supabase JS client's URL-session detection and only then sends the user to role
selection. Redirect allowlists and deployed link delivery must still be
verified in the Supabase project; they cannot be confirmed from this repository.
