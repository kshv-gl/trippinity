-- Local-only pgTAP verification for Phase 1A.
-- Run after supabase db reset, using disposable local Supabase data only.
-- The synthetic GoTrue rows exercise the same auth.users INSERT trigger for
-- email and Google provider metadata; they do not test external OAuth itself.
BEGIN;
SET LOCAL search_path = public, extensions, pg_catalog;

SELECT plan(53);

CREATE FUNCTION public.phase1a_test_fail_profile_shell()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.user_id = '00000000-0000-0000-0000-00000000a004'::uuid THEN
    RAISE EXCEPTION 'Phase 1A trigger rollback fixture' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.phase1a_test_fail_profile_shell()
  FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER phase1a_test_fail_profile_shell
BEFORE INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.phase1a_test_fail_profile_shell();

INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES
  (
    '00000000-0000-0000-0000-00000000a001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'phase1a-traveller@example.invalid', '',
    pg_catalog.now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  ),
  (
    '00000000-0000-0000-0000-00000000a002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'phase1a-planner@example.invalid', '',
    pg_catalog.now(),
    '{"provider":"google","providers":["google"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  ),
  (
    '00000000-0000-0000-0000-00000000a003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'phase1a-missing@example.invalid', '',
    pg_catalog.now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  );

DELETE FROM public.profiles WHERE user_id = '00000000-0000-0000-0000-00000000a003';

-- Seed User B as planner so User A's cross-role assertions target a real row.
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub', '00000000-0000-0000-0000-00000000a002', true
);
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000a002","role":"authenticated"}',
  true
);
SELECT public.select_account_type('planner'::public.account_type);
RESET ROLE;

SELECT ok(
  EXISTS (SELECT 1 FROM public.profiles WHERE user_id = '00000000-0000-0000-0000-00000000a001'),
  'Email-provider Auth insert creates a profile shell'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.profiles WHERE user_id = '00000000-0000-0000-0000-00000000a002'),
  'Google-provider Auth insert creates a profile shell'
);

-- Exercise the conflict-safe insert used by the Auth trigger. The trigger itself
-- is AFTER INSERT and is not re-fired for a duplicate auth.users conflict.
INSERT INTO public.profiles (user_id, account_type, onboarding_status)
VALUES (
  '00000000-0000-0000-0000-00000000a001',
  NULL,
  'role_selection_required'
) ON CONFLICT (user_id) DO NOTHING;

SELECT is(
  (SELECT count(*) FROM public.profiles WHERE user_id = '00000000-0000-0000-0000-00000000a001'),
  1::bigint,
  'Duplicate shell initialization leaves exactly one profile'
);
SELECT is(
  (SELECT account_type FROM public.profiles WHERE user_id = '00000000-0000-0000-0000-00000000a001'),
  NULL::public.account_type,
  'New profile has no account role'
);
SELECT is(
  (SELECT onboarding_status FROM public.profiles WHERE user_id = '00000000-0000-0000-0000-00000000a001'),
  'role_selection_required'::public.onboarding_status,
  'New profile starts at role selection'
);

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub', '00000000-0000-0000-0000-00000000a001', true
);
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000a001","role":"authenticated"}',
  true
);

SELECT lives_ok(
  $$SELECT public.select_account_type('traveller'::public.account_type)$$,
  'Authenticated user can select the traveller role'
);
SELECT is(
  (SELECT account_type FROM public.profiles WHERE user_id = auth.uid()),
  'traveller'::public.account_type,
  'Role selection is persisted'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.traveller_profiles WHERE user_id = auth.uid()),
  'Role selection creates the matching traveller profile'
);
SELECT throws_ok(
  $$SELECT public.select_account_type('planner'::public.account_type)$$,
  '23514',
  'Account role has already been selected and cannot be changed',
  'User cannot switch the selected account role'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET account_type = 'planner' WHERE user_id = auth.uid()$$,
  '42501',
  'permission denied for table profiles',
  'User cannot directly change the protected account role column'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET onboarding_status = 'complete' WHERE user_id = auth.uid()$$,
  '42501',
  'permission denied for table profiles',
  'User cannot directly change onboarding status'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET full_name = 'X' WHERE user_id = auth.uid()$$,
  '23514',
  'new row for relation "profiles" violates check constraint "profiles_full_name_min_length"',
  'Database enforces the frontend minimum full-name length'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET phone = '1234567890' WHERE user_id = auth.uid()$$,
  '23514',
  'new row for relation "profiles" violates check constraint "profiles_indian_mobile_phone"',
  'Database enforces the Indian mobile number format'
);
SELECT throws_ok(
  $$UPDATE public.traveller_profiles SET city = 'P' WHERE user_id = auth.uid()$$,
  '23514',
  'new row for relation "traveller_profiles" violates check constraint "traveller_city_min_length"',
  'Database enforces the frontend minimum city length'
);
SELECT throws_ok(
  $$SELECT public.complete_onboarding()$$,
  '23514',
  'A full name is required',
  'Incomplete required fields cannot be marked complete'
);
SELECT throws_ok(
  $$INSERT INTO public.planner_profiles (user_id) VALUES (auth.uid())$$,
  '42501',
  'permission denied for table planner_profiles',
  'Traveller cannot directly create a planner profile'
);
SELECT throws_ok(
  $$INSERT INTO public.planner_profiles (user_id)
    VALUES ('00000000-0000-0000-0000-00000000a002')$$,
  '42501',
  'permission denied for table planner_profiles',
  'User cannot create a planner profile for another account'
);
SELECT is(
  (SELECT count(*) FROM public.profiles WHERE user_id = '00000000-0000-0000-0000-00000000a002'),
  0::bigint,
  'User A cannot read User B profile'
);
WITH changed AS (
  UPDATE public.profiles SET full_name = 'Cross-user write'
  WHERE user_id = '00000000-0000-0000-0000-00000000a002'
  RETURNING user_id
)
SELECT is(
  (SELECT count(*) FROM changed),
  0::bigint,
  'User A cannot modify User B profile'
);
SELECT lives_ok(
  $$UPDATE public.profiles SET full_name = 'Traveller Test' WHERE user_id = auth.uid()$$,
  'User can update permitted personal fields on own profile'
);
SELECT is(
  (SELECT count(*) FROM public.planner_profiles WHERE user_id = '00000000-0000-0000-0000-00000000a002'),
  0::bigint,
  'Traveller cannot read a planner profile'
);
WITH changed AS (
  UPDATE public.planner_profiles SET business_name = 'Cross-role write'
  WHERE user_id = '00000000-0000-0000-0000-00000000a002'
  RETURNING user_id
)
SELECT is(
  (SELECT count(*) FROM changed),
  0::bigint,
  'Traveller cannot update a planner profile'
);
UPDATE public.profiles SET phone = '9876543210' WHERE user_id = auth.uid();
UPDATE public.traveller_profiles
SET city = 'Pune', state = 'Maharashtra',
    travel_interests = ARRAY['Adventure']::public.travel_interest[],
    preferred_travel_styles = ARRAY['Comfort']::public.travel_style[]
WHERE user_id = auth.uid();
SELECT lives_ok(
  $$SELECT public.complete_onboarding()$$,
  'Traveller can complete onboarding with valid required fields'
);
SELECT is(
  (SELECT onboarding_status FROM public.profiles WHERE user_id = auth.uid()),
  'complete'::public.onboarding_status,
  'Traveller completion state is persisted'
);
SELECT throws_ok(
  $$UPDATE public.traveller_profiles SET city = NULL WHERE user_id = auth.uid()$$,
  '23514',
  'Completed traveller onboarding fields cannot be cleared',
  'Completed traveller cannot clear required city'
);
SELECT is(
  (SELECT city FROM public.traveller_profiles WHERE user_id = auth.uid()),
  'Pune',
  'Rejected traveller update preserves required city'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub', '00000000-0000-0000-0000-00000000a002', true
);
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000a002","role":"authenticated"}',
  true
);

SELECT lives_ok(
  $$SELECT public.select_account_type('planner'::public.account_type)$$,
  'Authenticated user can select the planner role'
);
SELECT is(
  (SELECT account_type FROM public.profiles WHERE user_id = auth.uid()),
  'planner'::public.account_type,
  'Planner role is persisted'
);
SELECT is(
  (SELECT verification_status FROM public.planner_profiles WHERE user_id = auth.uid()),
  'pending_verification'::public.planner_verification_status,
  'New planner starts pending verification'
);
SELECT throws_ok(
  $$INSERT INTO public.traveller_profiles (user_id) VALUES (auth.uid())$$,
  '42501',
  NULL,
  'Planner cannot directly create a traveller profile'
);
SELECT throws_ok(
  $$UPDATE public.planner_profiles SET business_name = 'X' WHERE user_id = auth.uid()$$,
  '23514',
  'new row for relation "planner_profiles" violates check constraint "planner_business_name_min_length"',
  'Database enforces the frontend minimum business-name length'
);
SELECT throws_ok(
  $$UPDATE public.planner_profiles SET phone = '1234567890' WHERE user_id = auth.uid()$$,
  '23514',
  'new row for relation "planner_profiles" violates check constraint "planner_indian_mobile_phone"',
  'Database enforces the planner Indian mobile number format'
);
SELECT throws_ok(
  $$UPDATE public.planner_profiles SET city = 'P' WHERE user_id = auth.uid()$$,
  '23514',
  'new row for relation "planner_profiles" violates check constraint "planner_city_min_length"',
  'Database enforces the planner minimum city length'
);
SELECT throws_ok(
  $$UPDATE public.planner_profiles SET state = 'P' WHERE user_id = auth.uid()$$,
  '23514',
  'new row for relation "planner_profiles" violates check constraint "planner_state_min_length"',
  'Database enforces the planner minimum state length'
);
SELECT throws_ok(
  $$UPDATE public.planner_profiles
    SET verification_status = 'approved'
    WHERE user_id = auth.uid()$$,
  '42501',
  'permission denied for table planner_profiles',
  'Ordinary planner cannot update verification status'
);
SELECT is(
  (SELECT count(*) FROM public.traveller_profiles WHERE user_id = '00000000-0000-0000-0000-00000000a001'),
  0::bigint,
  'Planner cannot read a traveller profile'
);
WITH changed AS (
  UPDATE public.traveller_profiles SET city = 'Cross-role write'
  WHERE user_id = '00000000-0000-0000-0000-00000000a001'
  RETURNING user_id
)
SELECT is(
  (SELECT count(*) FROM changed),
  0::bigint,
  'Planner cannot update a traveller profile'
);
UPDATE public.profiles SET full_name = 'Planner Test' WHERE user_id = auth.uid();
UPDATE public.planner_profiles
SET business_name = 'Race Travel Co',
    business_description = 'A sufficiently detailed business description for database testing.',
    phone = '9876543210', city = 'Pune', state = 'Maharashtra',
    business_categories = ARRAY['Adventure travel']::public.planner_category[]
WHERE user_id = auth.uid();
SELECT lives_ok(
  $$SELECT public.complete_onboarding()$$,
  'Planner can complete onboarding with valid required fields'
);
SELECT is(
  (SELECT onboarding_status FROM public.profiles WHERE user_id = auth.uid()),
  'complete'::public.onboarding_status,
  'Planner completion state is persisted'
);
SELECT throws_ok(
  $$UPDATE public.planner_profiles SET business_name = NULL WHERE user_id = auth.uid()$$,
  '23514',
  'Completed planner onboarding fields cannot be cleared',
  'Completed planner cannot clear required business name'
);
SELECT is(
  (SELECT business_name FROM public.planner_profiles WHERE user_id = auth.uid()),
  'Race Travel Co',
  'Rejected planner update preserves required business name'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub', '00000000-0000-0000-0000-00000000a003', true
);
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000a003","role":"authenticated"}',
  true
);
SELECT throws_ok(
  $$SELECT public.select_account_type('traveller'::public.account_type)$$,
  '55000',
  'Profile shell is missing; retry after Auth initialization',
  'Role selection fails safely when the profile shell is missing'
);
SELECT throws_ok(
  $$SELECT public.complete_onboarding()$$,
  '23514',
  'Select an account role before completing onboarding',
  'Onboarding completion fails safely when the profile shell is missing'
);

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SELECT pg_catalog.set_config('request.jwt.claims', '', true);
SELECT throws_ok(
  $$SELECT * FROM public.profiles$$,
  '42501',
  NULL,
  'Unauthenticated role cannot read private profiles'
);
SELECT throws_ok(
  $$SELECT public.select_account_type('traveller'::public.account_type)$$,
  '42501',
  NULL,
  'Unauthenticated role cannot call role-selection RPC'
);
SELECT throws_ok(
  $$SELECT public.complete_onboarding()$$,
  '42501',
  NULL,
  'Unauthenticated role cannot call onboarding-completion RPC'
);

RESET ROLE;

SELECT ok(
  (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_class AS c
    JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN ('profiles', 'traveller_profiles', 'planner_profiles')
      AND c.relrowsecurity
  ) = 3,
  'RLS is enabled on every Phase 1A table'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM (VALUES
      ('public.set_updated_at()'),
      ('public.enforce_role_profile_owner_type()'),
      ('public.guard_completed_profile()'),
      ('public.guard_completed_traveller_profile()'),
      ('public.guard_completed_planner_profile()'),
      ('public.create_profile_for_auth_user()'),
      ('public.select_account_type(public.account_type)'),
      ('public.complete_onboarding()')
    ) AS expected(signature)
    JOIN pg_catalog.pg_proc AS p ON p.oid = expected.signature::regprocedure
    WHERE pg_catalog.pg_get_userbyid(p.proowner) <> 'postgres'
       OR NOT COALESCE(p.proconfig, ARRAY[]::text[]) @> ARRAY['search_path=pg_catalog']
  ),
  'All functions are owned by postgres and use the pinned search_path'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM (VALUES
      ('public.set_updated_at()', false),
      ('public.enforce_role_profile_owner_type()', true),
      ('public.guard_completed_profile()', false),
      ('public.guard_completed_traveller_profile()', false),
      ('public.guard_completed_planner_profile()', false),
      ('public.create_profile_for_auth_user()', true),
      ('public.select_account_type(public.account_type)', true),
      ('public.complete_onboarding()', true)
    ) AS expected(signature, should_be_definer)
    JOIN pg_catalog.pg_proc AS p ON p.oid = expected.signature::regprocedure
    WHERE p.prosecdef IS DISTINCT FROM expected.should_be_definer
  ),
  'SECURITY DEFINER status matches the documented function roles'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM (VALUES
      ('public.set_updated_at()'),
      ('public.enforce_role_profile_owner_type()'),
      ('public.guard_completed_profile()'),
      ('public.guard_completed_traveller_profile()'),
      ('public.guard_completed_planner_profile()'),
      ('public.create_profile_for_auth_user()')
    ) AS expected(signature)
    WHERE pg_catalog.has_function_privilege('anon', expected.signature, 'EXECUTE')
       OR pg_catalog.has_function_privilege('authenticated', expected.signature, 'EXECUTE')
       OR pg_catalog.has_function_privilege('service_role', expected.signature, 'EXECUTE')
  ),
  'Trigger/helper functions cannot be directly executed by app roles'
);

SELECT ok(
  pg_catalog.has_function_privilege('authenticated', 'public.select_account_type(public.account_type)', 'EXECUTE')
  AND pg_catalog.has_function_privilege('authenticated', 'public.complete_onboarding()', 'EXECUTE')
  AND NOT pg_catalog.has_function_privilege('anon', 'public.select_account_type(public.account_type)', 'EXECUTE')
  AND NOT pg_catalog.has_function_privilege('anon', 'public.complete_onboarding()', 'EXECUTE')
  AND NOT pg_catalog.has_function_privilege('service_role', 'public.select_account_type(public.account_type)', 'EXECUTE')
  AND NOT pg_catalog.has_function_privilege('service_role', 'public.complete_onboarding()', 'EXECUTE'),
  'Only authenticated users can execute the two user-scoped RPCs'
);

SELECT throws_ok(
  $$INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) VALUES (
      '00000000-0000-0000-0000-00000000a004',
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated', 'phase1a-failure@example.invalid', '',
      pg_catalog.now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
    )$$,
  '23514',
  'Phase 1A trigger rollback fixture',
  'Profile-shell trigger failure aborts Auth user insertion'
);
SELECT is(
  (SELECT count(*) FROM auth.users WHERE id = '00000000-0000-0000-0000-00000000a004'),
  0::bigint,
  'Failed profile initialization leaves no Auth user row'
);

DROP TRIGGER phase1a_test_fail_profile_shell ON public.profiles;
DROP FUNCTION public.phase1a_test_fail_profile_shell();

SELECT * FROM finish();
ROLLBACK;
