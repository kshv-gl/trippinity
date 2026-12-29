-- Phase 1A: identity and onboarding foundation.
-- Application-owned objects only; no Supabase-managed schema is altered.
BEGIN;

CREATE TYPE public.account_type AS ENUM ('traveller', 'planner');
CREATE TYPE public.onboarding_status AS ENUM (
  'role_selection_required',
  'profile_incomplete',
  'complete'
);
CREATE TYPE public.gender_identity AS ENUM (
  'woman',
  'man',
  'non_binary',
  'prefer_not_to_say'
);
CREATE TYPE public.travel_interest AS ENUM (
  'Adventure',
  'Trekking',
  'Solo travel',
  'Group travel',
  'Luxury travel',
  'Cultural experiences',
  'Budget travel',
  'Wildlife and nature',
  'International travel',
  'Customised trips'
);
CREATE TYPE public.travel_style AS ENUM (
  'Budget',
  'Comfort',
  'Luxury',
  'Adventure',
  'Flexible / Mixed'
);
CREATE TYPE public.planner_category AS ENUM (
  'Trekking and hiking',
  'Adventure travel',
  'Group tours',
  'Cultural experiences',
  'Wildlife and nature',
  'International travel',
  'Customised trips'
);
CREATE TYPE public.planner_verification_status AS ENUM (
  'pending_verification',
  'approved',
  'rejected'
);

CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  account_type public.account_type,
  full_name text,
  phone text,
  avatar_path text,
  onboarding_status public.onboarding_status NOT NULL DEFAULT 'role_selection_required',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_full_name_min_length CHECK (
    full_name IS NULL OR pg_catalog.char_length(btrim(full_name)) >= 2
  ),
  CONSTRAINT profiles_indian_mobile_phone CHECK (
    phone IS NULL OR phone ~ '^[6-9][0-9]{9}$'
  ),
  CONSTRAINT profiles_avatar_path_nonempty CHECK (avatar_path IS NULL OR btrim(avatar_path) <> ''),
  CONSTRAINT profiles_role_matches_onboarding_status CHECK (
    (account_type IS NULL AND onboarding_status = 'role_selection_required')
    OR
    (account_type IS NOT NULL AND onboarding_status IN ('profile_incomplete', 'complete'))
  )
);

COMMENT ON TABLE public.profiles IS
  'Application-owned profile shell, one row per auth.users user. Role is selected once through select_account_type.';
COMMENT ON COLUMN public.profiles.avatar_path IS
  'Storage object path only. No Storage bucket or public URL is created in Phase 1A.';
COMMENT ON COLUMN public.profiles.onboarding_status IS
  'Changed only by the role-selection and completion functions, not by direct client updates.';

CREATE TABLE public.traveller_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.profiles (user_id) ON DELETE CASCADE,
  date_of_birth date,
  gender public.gender_identity,
  city text,
  state text,
  travel_interests public.travel_interest[] NOT NULL DEFAULT ARRAY[]::public.travel_interest[],
  preferred_travel_styles public.travel_style[] NOT NULL DEFAULT ARRAY[]::public.travel_style[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT traveller_city_min_length CHECK (
    city IS NULL OR pg_catalog.char_length(btrim(city)) >= 2
  ),
  CONSTRAINT traveller_state_min_length CHECK (
    state IS NULL OR pg_catalog.char_length(btrim(state)) >= 2
  ),
  CONSTRAINT traveller_interests_no_nulls CHECK (array_position(travel_interests, NULL) IS NULL),
  CONSTRAINT traveller_styles_no_nulls CHECK (array_position(preferred_travel_styles, NULL) IS NULL)
);

COMMENT ON TABLE public.traveller_profiles IS
  'Traveller-only onboarding details; rows are created atomically when the account selects traveller.';

CREATE TABLE public.planner_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.profiles (user_id) ON DELETE CASCADE,
  business_name text,
  business_description text,
  phone text,
  city text,
  state text,
  years_experience integer,
  business_categories public.planner_category[] NOT NULL DEFAULT ARRAY[]::public.planner_category[],
  website text,
  social_links text[] NOT NULL DEFAULT ARRAY[]::text[],
  logo_path text,
  verification_status public.planner_verification_status NOT NULL DEFAULT 'pending_verification',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT planner_business_name_min_length CHECK (
    business_name IS NULL OR pg_catalog.char_length(btrim(business_name)) >= 2
  ),
  CONSTRAINT planner_description_nonempty CHECK (
    business_description IS NULL OR btrim(business_description) <> ''
  ),
  CONSTRAINT planner_indian_mobile_phone CHECK (
    phone IS NULL OR phone ~ '^[6-9][0-9]{9}$'
  ),
  CONSTRAINT planner_city_min_length CHECK (
    city IS NULL OR pg_catalog.char_length(btrim(city)) >= 2
  ),
  CONSTRAINT planner_state_min_length CHECK (
    state IS NULL OR pg_catalog.char_length(btrim(state)) >= 2
  ),
  CONSTRAINT planner_years_experience_nonnegative CHECK (
    years_experience IS NULL OR years_experience >= 0
  ),
  CONSTRAINT planner_business_categories_no_nulls CHECK (
    array_position(business_categories, NULL) IS NULL
  ),
  CONSTRAINT planner_social_links_no_nulls CHECK (array_position(social_links, NULL) IS NULL),
  CONSTRAINT planner_website_nonempty CHECK (website IS NULL OR btrim(website) <> ''),
  CONSTRAINT planner_logo_path_nonempty CHECK (logo_path IS NULL OR btrim(logo_path) <> '')
);

COMMENT ON TABLE public.planner_profiles IS
  'Planner-only business details. Verification is protected from ordinary user writes.';
COMMENT ON COLUMN public.planner_profiles.verification_status IS
  'Starts pending_verification. Approval is reserved for a trusted administrative process.';

CREATE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_set_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER traveller_profiles_set_updated_at
BEFORE UPDATE ON public.traveller_profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER planner_profiles_set_updated_at
BEFORE UPDATE ON public.planner_profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Used only by role-profile table triggers. It prevents cross-role rows even
-- for privileged writers; ordinary authenticated users receive no INSERT grant.
CREATE FUNCTION public.enforce_role_profile_owner_type()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  expected_type public.account_type;
  actual_type public.account_type;
BEGIN
  expected_type := CASE TG_TABLE_NAME
    WHEN 'traveller_profiles' THEN 'traveller'::public.account_type
    WHEN 'planner_profiles' THEN 'planner'::public.account_type
    ELSE NULL
  END;

  IF expected_type IS NULL THEN
    RAISE EXCEPTION 'Unsupported role profile table'
      USING ERRCODE = '22023';
  END IF;

  SELECT p.account_type
    INTO actual_type
    FROM public.profiles AS p
   WHERE p.user_id = NEW.user_id;

  IF NOT FOUND OR actual_type IS DISTINCT FROM expected_type THEN
    RAISE EXCEPTION 'Role-specific profile does not match the selected account type'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER traveller_profile_owner_type
BEFORE INSERT OR UPDATE OF user_id ON public.traveller_profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_role_profile_owner_type();

CREATE TRIGGER planner_profile_owner_type
BEFORE INSERT OR UPDATE OF user_id ON public.planner_profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_role_profile_owner_type();

-- Keep a completed onboarding state truthful if owners later edit required data.
CREATE FUNCTION public.guard_completed_profile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.onboarding_status = 'complete' THEN
    IF NEW.account_type IS NULL OR NEW.full_name IS NULL OR btrim(NEW.full_name) = '' THEN
      RAISE EXCEPTION 'Completed onboarding requires an account type and full name'
        USING ERRCODE = '23514';
    END IF;

    IF NEW.account_type = 'traveller'::public.account_type AND (
      NEW.phone IS NULL OR btrim(NEW.phone) = '' OR NOT EXISTS (
      SELECT 1
        FROM public.traveller_profiles AS t
       WHERE t.user_id = NEW.user_id
         AND t.city IS NOT NULL AND btrim(t.city) <> ''
         AND t.state IS NOT NULL AND btrim(t.state) <> ''
         AND cardinality(t.travel_interests) > 0
         AND cardinality(t.preferred_travel_styles) > 0
      )
    ) THEN
      RAISE EXCEPTION 'Completed traveller onboarding requires location and preferences'
        USING ERRCODE = '23514';
    END IF;

    IF NEW.account_type = 'planner'::public.account_type AND NOT EXISTS (
      SELECT 1
        FROM public.planner_profiles AS p
       WHERE p.user_id = NEW.user_id
         AND p.business_name IS NOT NULL AND btrim(p.business_name) <> ''
         AND p.business_description IS NOT NULL AND length(btrim(p.business_description)) >= 20
         AND p.phone IS NOT NULL AND btrim(p.phone) <> ''
         AND p.city IS NOT NULL AND btrim(p.city) <> ''
         AND p.state IS NOT NULL AND btrim(p.state) <> ''
         AND cardinality(p.business_categories) > 0
    ) THEN
      RAISE EXCEPTION 'Completed planner onboarding requires business details'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE FUNCTION public.guard_completed_traveller_profile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  current_status public.onboarding_status;
BEGIN
  SELECT p.onboarding_status
    INTO current_status
    FROM public.profiles AS p
   WHERE p.user_id = NEW.user_id
   FOR UPDATE;

  IF current_status = 'complete' AND (
    NEW.city IS NULL OR btrim(NEW.city) = ''
    OR NEW.state IS NULL OR btrim(NEW.state) = ''
    OR cardinality(NEW.travel_interests) = 0
    OR cardinality(NEW.preferred_travel_styles) = 0
  ) THEN
    RAISE EXCEPTION 'Completed traveller onboarding fields cannot be cleared'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE FUNCTION public.guard_completed_planner_profile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  current_status public.onboarding_status;
BEGIN
  SELECT p.onboarding_status
    INTO current_status
    FROM public.profiles AS p
   WHERE p.user_id = NEW.user_id
   FOR UPDATE;

  IF current_status = 'complete' AND (
    NEW.business_name IS NULL OR btrim(NEW.business_name) = ''
    OR NEW.business_description IS NULL OR length(btrim(NEW.business_description)) < 20
    OR NEW.phone IS NULL OR btrim(NEW.phone) = ''
    OR NEW.city IS NULL OR btrim(NEW.city) = ''
    OR NEW.state IS NULL OR btrim(NEW.state) = ''
    OR cardinality(NEW.business_categories) = 0
  ) THEN
    RAISE EXCEPTION 'Completed planner onboarding fields cannot be cleared'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_guard_completed
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_completed_profile();

CREATE TRIGGER traveller_profiles_guard_completed
BEFORE INSERT OR UPDATE ON public.traveller_profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_completed_traveller_profile();

CREATE TRIGGER planner_profiles_guard_completed
BEFORE INSERT OR UPDATE ON public.planner_profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_completed_planner_profile();

CREATE FUNCTION public.create_profile_for_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, account_type, onboarding_status)
  VALUES (NEW.id, NULL, 'role_selection_required')
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.create_profile_for_auth_user() IS
  'Creates only a roleless application profile shell for each Auth user.';

CREATE TRIGGER on_auth_user_created_create_profile
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.create_profile_for_auth_user();

CREATE FUNCTION public.select_account_type(p_account_type public.account_type)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  current_user_id uuid := auth.uid();
  current_profile public.profiles;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.*
    INTO current_profile
    FROM public.profiles AS p
   WHERE p.user_id = current_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile shell is missing; retry after Auth initialization'
      USING ERRCODE = '55000';
  END IF;

  IF current_profile.account_type IS NULL THEN
    UPDATE public.profiles
       SET account_type = p_account_type,
           onboarding_status = 'profile_incomplete'
     WHERE user_id = current_user_id
     RETURNING * INTO current_profile;

    IF p_account_type = 'traveller'::public.account_type THEN
      INSERT INTO public.traveller_profiles (user_id)
      VALUES (current_user_id)
      ON CONFLICT (user_id) DO NOTHING;
    ELSE
      INSERT INTO public.planner_profiles (user_id)
      VALUES (current_user_id)
      ON CONFLICT (user_id) DO NOTHING;
    END IF;
  ELSIF current_profile.account_type <> p_account_type THEN
    RAISE EXCEPTION 'Account role has already been selected and cannot be changed'
      USING ERRCODE = '23514';
  END IF;

  RETURN current_profile;
END;
$$;

COMMENT ON FUNCTION public.select_account_type(public.account_type) IS
  'Atomically selects the single account role once and creates the matching role-specific profile.';

CREATE FUNCTION public.complete_onboarding()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  current_user_id uuid := auth.uid();
  current_profile public.profiles;
  details_ready boolean := false;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.*
    INTO current_profile
    FROM public.profiles AS p
   WHERE p.user_id = current_user_id
   FOR UPDATE;

  IF NOT FOUND OR current_profile.account_type IS NULL THEN
    RAISE EXCEPTION 'Select an account role before completing onboarding'
      USING ERRCODE = '23514';
  END IF;

  IF current_profile.onboarding_status = 'complete' THEN
    RETURN;
  END IF;

  IF current_profile.onboarding_status <> 'profile_incomplete' THEN
    RAISE EXCEPTION 'Profile is not in an onboarding state'
      USING ERRCODE = '23514';
  END IF;

  IF current_profile.full_name IS NULL OR btrim(current_profile.full_name) = '' THEN
    RAISE EXCEPTION 'A full name is required'
      USING ERRCODE = '23514';
  END IF;

  IF current_profile.account_type = 'traveller'::public.account_type THEN
    SELECT EXISTS (
      SELECT 1
        FROM public.traveller_profiles AS t
       WHERE t.user_id = current_user_id
         AND current_profile.phone IS NOT NULL AND btrim(current_profile.phone) <> ''
         AND t.city IS NOT NULL AND btrim(t.city) <> ''
         AND t.state IS NOT NULL AND btrim(t.state) <> ''
         AND cardinality(t.travel_interests) > 0
         AND cardinality(t.preferred_travel_styles) > 0
    ) INTO details_ready;
  ELSE
    SELECT EXISTS (
      SELECT 1
        FROM public.planner_profiles AS p
       WHERE p.user_id = current_user_id
         AND p.business_name IS NOT NULL AND btrim(p.business_name) <> ''
         AND p.business_description IS NOT NULL AND length(btrim(p.business_description)) >= 20
         AND p.phone IS NOT NULL AND btrim(p.phone) <> ''
         AND p.city IS NOT NULL AND btrim(p.city) <> ''
         AND p.state IS NOT NULL AND btrim(p.state) <> ''
         AND cardinality(p.business_categories) > 0
    ) INTO details_ready;
  END IF;

  IF NOT details_ready THEN
    RAISE EXCEPTION 'Required onboarding fields are incomplete'
      USING ERRCODE = '23514';
  END IF;

  UPDATE public.profiles
     SET onboarding_status = 'complete'
   WHERE user_id = current_user_id;
END;
$$;

COMMENT ON FUNCTION public.complete_onboarding() IS
  'Marks onboarding complete only after required role-specific fields are present.';

-- Pin ownership of every function. Supabase migrations are expected to execute
-- as postgres; making that assumption explicit keeps SECURITY DEFINER behavior
-- reviewable instead of inheriting an accidental deploy-role owner.
ALTER FUNCTION public.set_updated_at() OWNER TO postgres;
ALTER FUNCTION public.enforce_role_profile_owner_type() OWNER TO postgres;
ALTER FUNCTION public.guard_completed_profile() OWNER TO postgres;
ALTER FUNCTION public.guard_completed_traveller_profile() OWNER TO postgres;
ALTER FUNCTION public.guard_completed_planner_profile() OWNER TO postgres;
ALTER FUNCTION public.create_profile_for_auth_user() OWNER TO postgres;
ALTER FUNCTION public.select_account_type(public.account_type) OWNER TO postgres;
ALTER FUNCTION public.complete_onboarding() OWNER TO postgres;

-- Trigger functions are invoked by PostgreSQL's trigger machinery. Removing
-- direct EXECUTE from API roles does not prevent a trigger from firing.
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.enforce_role_profile_owner_type() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.guard_completed_profile() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.guard_completed_traveller_profile() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.guard_completed_planner_profile() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.create_profile_for_auth_user() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.select_account_type(public.account_type) FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.complete_onboarding() FROM PUBLIC, anon, service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traveller_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planner_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.traveller_profiles FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.planner_profiles FROM PUBLIC, anon, authenticated, service_role;

GRANT USAGE ON TYPE public.account_type TO authenticated;
GRANT USAGE ON TYPE public.onboarding_status TO authenticated;
GRANT USAGE ON TYPE public.gender_identity TO authenticated;
GRANT USAGE ON TYPE public.travel_interest TO authenticated;
GRANT USAGE ON TYPE public.travel_style TO authenticated;
GRANT USAGE ON TYPE public.planner_category TO authenticated;
GRANT USAGE ON TYPE public.planner_verification_status TO authenticated;

GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, phone, avatar_path) ON TABLE public.profiles TO authenticated;

GRANT SELECT ON TABLE public.traveller_profiles TO authenticated;
GRANT UPDATE (
  date_of_birth,
  gender,
  city,
  state,
  travel_interests,
  preferred_travel_styles
) ON TABLE public.traveller_profiles TO authenticated;

GRANT SELECT ON TABLE public.planner_profiles TO authenticated;
GRANT UPDATE (
  business_name,
  business_description,
  phone,
  city,
  state,
  years_experience,
  business_categories,
  website,
  social_links,
  logo_path
) ON TABLE public.planner_profiles TO authenticated;

CREATE POLICY profiles_select_own
ON public.profiles FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY profiles_update_own_personal_fields
ON public.profiles FOR UPDATE TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY traveller_profiles_select_own
ON public.traveller_profiles FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.user_id = (SELECT auth.uid()) AND p.account_type = 'traveller'
  )
);

CREATE POLICY traveller_profiles_update_own
ON public.traveller_profiles FOR UPDATE TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.user_id = (SELECT auth.uid()) AND p.account_type = 'traveller'
  )
)
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.user_id = (SELECT auth.uid()) AND p.account_type = 'traveller'
  )
);

CREATE POLICY planner_profiles_select_own
ON public.planner_profiles FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.user_id = (SELECT auth.uid()) AND p.account_type = 'planner'
  )
);

CREATE POLICY planner_profiles_update_own
ON public.planner_profiles FOR UPDATE TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.user_id = (SELECT auth.uid()) AND p.account_type = 'planner'
  )
)
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.user_id = (SELECT auth.uid()) AND p.account_type = 'planner'
  )
);

GRANT EXECUTE ON FUNCTION public.select_account_type(public.account_type) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_onboarding() TO authenticated;

COMMIT;
