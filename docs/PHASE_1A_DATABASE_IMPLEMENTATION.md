# Phase 1A — Identity and Onboarding Database Implementation

**Status:** Migration successfully applied to the local Supabase Docker database. All 53 pgTAP assertions and all 4 concurrency scenarios passed. Function ownership, pinned search paths, execution privileges, table and column privileges, all six RLS policies, and the Auth user creation trigger were verified. The hosted Supabase project was not modified or tested.
**Date:** 2026-12-29
**Frontend branch:** feature/v0-role-onboarding-fresh

## 1. Files created

1. supabase/migrations/20261229120000_phase_1a_identity_onboarding.sql
2. supabase/tests/phase_1a_identity.test.sql
3. supabase/tests/phase_1a_concurrency.sh
4. docs/PHASE_1A_DATABASE_IMPLEMENTATION.md

The existing src/integrations/supabase/types.ts was not changed in Phase 1A. Existing reports, generated types, environment files, and backend uncommitted changes were preserved.

## 2. Repository and local environment inspection

- **Confirmed:** Frontend branch is feature/v0-role-onboarding-fresh. Its working tree already contained untracked docs/CODEX_PHASE_0_AUDIT.md and docs/ISSUE_AUDIT_REPORT.md; both remain unchanged.
- **Confirmed:** Supabase files were supabase/config.toml and Edge Function source under supabase/functions. No migration/test directory existed before this work.
- **Confirmed:** supabase/config.toml has local project_id kqgcnnsmcehsykfaccpf, while the supplied intended remote reference is mjwmxoigqnciafythuzg. The config value is local project naming and does not prove a remote link. It was not changed.
- The hosted Supabase project was not modified or tested in this phase.
- No secrets were read or printed. No environment files were opened.

## 3. Schema design

### profiles

The migration creates one row per auth.users user. user_id is a UUID primary key and foreign key with ON DELETE CASCADE. account_type is nullable only while role selection is required, then constrained to traveller or planner. onboarding_status is an enum with role_selection_required, profile_incomplete, and complete. A check constraint keeps role nullability consistent with status.

full_name, phone and avatar_path are shared profile fields. avatar_path was chosen over avatar_url because no Storage bucket or upload policies exist; it stores only a path and does not create Storage infrastructure. created_at/updated_at are timestamptz values. Non-null full_name requires at least two trimmed characters. Non-null phone must match the current Indian mobile rule: exactly ten digits, first digit 6 through 9.

### traveller_profiles

One-to-one user_id primary/foreign key to profiles, cascading on deletion. Optional date_of_birth and gender; city/state nullable until completion and at least two trimmed characters when set; travel_interests and preferred_travel_styles are arrays of constrained enums; created_at/updated_at.

The current UI supports multiple interests and travel styles, so enum arrays avoid unnecessary join tables in this phase. If interests need independent metadata or heavy analytical querying later, normalize into child rows. Gender values match current UI options. No age rule is invented.

### planner_profiles

One-to-one user_id primary/foreign key to profiles, cascading on deletion. Contains business name/description, business contact phone, city/state, optional experience, business categories, optional website, social_links, logo_path, and verification status. New rows default to pending_verification. created_at/updated_at are timestamptz. Business name/city/state require two trimmed characters when set; business phone uses the same Indian mobile rule.

Planner contact phone remains separate from profiles.phone so personal and business contact can differ. Categories and social links are arrays because current UI supports multiple categories and does not need per-link metadata. Website/social values remain text because the UI accepts a URL or handle; stricter validation needs an explicit product contract. Required business data stays nullable during onboarding and is validated when completion is requested.

### Integrity and normalization decisions

- Enums constrain role, onboarding state, gender, interests, travel styles, planner categories and verification states.
- Primary/foreign keys enforce at most one profile per Auth user and at most one role-specific row per user.
- Role selection atomically creates the matching role profile; a trigger also blocks cross-role rows through privileged write paths.
- Role selection is immutable for ordinary users; repeating the same choice is idempotent and selecting another role errors.
- Onboarding completion is explicit and only set by a function that validates required fields. Completed records cannot have required fields cleared by ordinary profile updates. Role-specific update guards lock the owning profile before checking completion status, serializing them with complete_onboarding.
- The migration does not add marketplace tables, payment data, admin workflows, role switching, Storage buckets or changes to Supabase-managed schemas.
- Phone values are text and constrained to the existing frontend Indian mobile rule. This deliberately matches the current frontend product scope; supporting international phone numbers requires a coordinated validation/product change, not a silent SQL relaxation.
- The frontend and database both require two trimmed characters for full name, city, state and planner business name; planner description requires at least 20 trimmed characters; role preference/category arrays require at least one item at completion; years of experience cannot be negative. The DB repeats these rules so callers cannot bypass them.
- Date of birth and gender are optional. Website/social links remain optional; social links accept handles, so no URL-only constraint is imposed.
- No URL constraint is imposed on social links because current inputs allow handles. Profile and logo path fields remain unusable for upload until Storage is designed.

## 4. Profile initialization trigger

An AFTER INSERT trigger on auth.users calls public.create_profile_for_auth_user(). It inserts only a shell with account_type NULL and onboarding_status role_selection_required. It reads no user metadata and creates no traveller/planner row.

The function is SECURITY DEFINER because Auth user creation cannot use a client INSERT policy. It fixes search_path to pg_catalog, schema-qualifies application objects, and revokes execute from PUBLIC, anon, authenticated and service_role. The insert is idempotent via ON CONFLICT (user_id) DO NOTHING. The same auth.users insertion trigger applies to email and Google identities.

Trigger failure aborts the Auth insertion transaction; signup may fail instead of leaving an Auth user without a shell. The app should surface an Auth error and retry only after the cause is fixed. For an existing Auth row without a profile (created before trigger installation or through a privileged nonstandard path), a trusted operator can insert a roleless shell after checking absence. No public arbitrary-user repair RPC is added.

The test uses synthetic auth.users rows with email and Google provider metadata. It validates the database trigger path, not the external Google OAuth flow. Because the trigger is AFTER INSERT, an Auth primary-key conflict does not re-fire it; the duplicate-shell assertion exercises the same ON CONFLICT behavior used by the trigger body instead.

## 5. Role naming and frontend integration boundary

The migration’s canonical enum value is planner. Existing UI types/pages still use operator. This phase does not rename UI routes, labels, or components. The Phase 1B integration must map the existing UI value operator to the database value planner at the RPC boundary; traveller maps to traveller. The RPC must receive only traveller or planner. Do not pass operator into the database enum. Mapping tests should cover both roles before wiring the RPC.

## 6. RLS and protected fields

RLS is enabled on all three tables.

- Authenticated owners may SELECT their own profile and matching role-specific profile.
- Owners may UPDATE only permitted personal/onboarding columns. RLS verifies ownership and selected role.
- There are no user INSERT or DELETE grants/policies. The trigger and select_account_type function create records.
- No authenticated UPDATE grant exists for account_type or onboarding_status.
- No authenticated UPDATE grant exists for planner verification_status.
- select_account_type derives the user from auth.uid(), locks their profile, selects a role only once, and creates the matching role-specific row. EXECUTE is granted only to authenticated.
- complete_onboarding validates required role data and changes onboarding status. EXECUTE is granted only to authenticated.
- Trigger-only SECURITY DEFINER functions have fixed search paths and execute privilege revoked from app roles.
- Direct EXECUTE is also revoked from service_role because there is no trusted server caller for these functions in Phase 1A. PostgreSQL trigger invocation does not require application roles to have direct EXECUTE at runtime; the migration role creates the triggers.

RLS alone would not protect columns on a user’s own row, so column-level grants are used. Planner approval is not implemented; ordinary users cannot self-verify.

## 7. Function ownership, execution mode and ACLs

The migration explicitly alters all eight functions to owner postgres. The local verification confirmed postgres ownership for all eight functions. Every function pins search_path to pg_catalog and schema-qualifies public/auth objects; the pinned search paths were verified locally.

| Function | Mode | Owner | Direct EXECUTE | Intended use |
|---|---|---|---|---|
| set_updated_at() | Invoker | postgres | Revoked from PUBLIC, anon, authenticated, service_role | Trigger only |
| enforce_role_profile_owner_type() | SECURITY DEFINER | postgres | Revoked from PUBLIC, anon, authenticated, service_role | Trigger only; checks child role against profile |
| guard_completed_profile() | Invoker | postgres | Revoked from PUBLIC, anon, authenticated, service_role | Trigger only; validates completed profile state |
| guard_completed_traveller_profile() | Invoker | postgres | Revoked from PUBLIC, anon, authenticated, service_role | Trigger only; locks parent profile, validates traveller fields |
| guard_completed_planner_profile() | Invoker | postgres | Revoked from PUBLIC, anon, authenticated, service_role | Trigger only; locks parent profile, validates planner fields |
| create_profile_for_auth_user() | SECURITY DEFINER | postgres | Revoked from PUBLIC, anon, authenticated, service_role | Auth trigger only |
| select_account_type(account_type) | SECURITY DEFINER | postgres | authenticated only | User-scoped role-selection RPC; identity from auth.uid() |
| complete_onboarding() | SECURITY DEFINER | postgres | authenticated only | User-scoped completion RPC; identity from auth.uid() |

The SECURITY DEFINER functions have no arbitrary user_id parameter. Trigger helpers are not intended for direct invocation. The role-selection and completion RPCs operate only on auth.uid() and have no service-role use in this phase. The pgTAP file checks ownership, proconfig/search_path, SECURITY DEFINER flags and effective execute privileges; all corresponding checks passed locally.

## 8. Concurrency behavior

complete_onboarding locks the profiles row first. Each traveller/planner update guard now locks that same owner profile row before reading onboarding_status. Under PostgreSQL READ COMMITTED, a role-profile edit that reaches the guard while completion owns the row waits. After the lock is released, the guard observes the committed status: if complete, an update clearing a required field errors; if the edit commits first, completion observes the changed child row and fails its required-field check if necessary. Under stronger isolation, a serialization failure is acceptable and must be retried as a whole transaction; stale completion must not commit.

The guards use a consistent parent-profile lock. Completion does not take a child row lock, so the described parent lock does not form a parent/child lock cycle in these paths. The local two-session concurrency validation passed.

supabase/tests/phase_1a_concurrency.sh uses separate psql sessions and only permits localhost/127.0.0.1/::1 on the default local Supabase port 54322. It exercises traveller completion versus city clearing, planner completion versus business-name clearing, concurrent same-role calls, and conflicting role calls. It polls pg_stat_activity to ensure the second session is actually waiting; tests fail if the expected lock wait or rejection does not occur. It requires a local superuser connection to inspect the other test session.

## 9. Tests and results

supabase/tests/phase_1a_identity.test.sql contains 53 pgTAP assertions. Coverage includes email/Google-metadata Auth inserts and roleless shells; role selection and lock-in; missing-shell and unauthenticated RPC errors; direct protected-column denial; cross-user and cross-role isolation; successful completion and rejection of clearing completed required fields; name/location/phone constraints; pending planner status and verification tampering; RLS on every table; function owner/search_path/SECURITY DEFINER/execute ACL expectations; and Auth insertion rollback when profile creation raises.

The duplicate-shell assertion directly repeats the trigger body’s conflict-safe profile insert; an AFTER INSERT trigger is not re-fired by an Auth primary-key conflict. The separate shell test covers concurrent completion/field updates and same/conflicting role calls; it is not included in the pgTAP plan count.

**Local verification results:** The migration was successfully applied to the local Supabase Docker database. All 53/53 pgTAP assertions passed, and all 4/4 concurrency scenarios passed. All eight functions were verified as postgres-owned with pinned search_path; function execution privileges, table-level and column-level privileges, and all six RLS policies were verified. The Auth user creation trigger was verified. The synthetic Google provider row validates the auth.users trigger path only, not the external Google OAuth flow. The hosted Supabase project was not modified or tested.

## 10. Local validation commands

The following commands were used for local verification from the frontend repository root:

1. supabase start
2. supabase db reset
3. supabase test db
4. bash supabase/tests/phase_1a_concurrency.sh

These commands are intended for the local Supabase stack. Do not run supabase link, supabase db push, or other remote commands for this phase. db reset recreates the local database and is destructive to local Supabase data, so use only a disposable environment.

If generated types are needed in a later phase, generate them from the local schema:

supabase gen types typescript --local > src/integrations/supabase/types.ts

Review the generated diff before accepting it. Do not generate from a linked/remote project for this phase. If pgTAP is unavailable locally, use the supported local Supabase pgTAP setup; do not make ad hoc remote extension/schema changes.

## 11. Remaining limitations and security concerns

- The successful results above cover local Supabase only; the hosted project was not modified or tested.
- No Storage bucket/policies exist; avatar_path and logo_path cannot upload yet.
- Planner approval is intentionally unavailable; planners stay pending_verification.
- Account deletion cascades profile rows. Future booking/review retention and Storage object cleanup need an explicit policy.
- Generated frontend types remain stale until generated from the applied local schema.
- Synthetic Google metadata in SQL tests does not test OAuth callbacks/provider config.
- The postgres ownership transfer, effective function ACLs, and trigger execution after direct EXECUTE revocation were verified on the local Supabase version used for this run.
- The psql concurrency test assumes the default local database port 54322 and a local superuser able to observe pg_stat_activity. It refuses non-local hosts and non-default ports.
- The test’s auth.users fixture columns and pgTAP placement in extensions were verified against the local GoTrue/Supabase version used for this run.
- Tests only assert required-field constraints in SQL; international phone formats remain unsupported until the frontend and database rule are changed together.
- No frontend components, auth flows, backend source, environment files or production database were changed.

## 12. Exact next steps for Phase 1B

1. Map frontend operator to database planner at the Phase 1B RPC boundary; keep UI route and display naming out of the DB contract.
2. Implement frontend profile reads and role/onboarding writes in a separate phase, preserving current email confirmation and OAuth behavior.
3. Generate local TypeScript types if needed for integration, then review the diff.
4. Treat any hosted Supabase validation or application as a separate activity; no production or hosted verification is claimed here.
