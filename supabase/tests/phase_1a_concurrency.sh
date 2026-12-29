#!/usr/bin/env bash
# Local-only two-session race test for completion vs required-field clearing.
# Requires psql and the default local Supabase Postgres port 54322.
set -euo pipefail

host="${PGHOST:-127.0.0.1}"
port="${PGPORT:-54322}"
if [[ "$host" != "127.0.0.1" && "$host" != "localhost" && "$host" != "::1" ]]; then
  echo "Refusing non-local PGHOST: $host" >&2
  exit 2
fi
if [[ "$port" != "54322" ]]; then
  echo "Refusing non-default local Supabase port: $port" >&2
  exit 2
fi
export PGHOST="$host"
export PGPORT="$port"
export PGDATABASE="${PGDATABASE:-postgres}"
export PGUSER="${PGUSER:-postgres}"

psql_local() {
  psql -X -qAt -v ON_ERROR_STOP=1 "$@"
}

traveller_id="00000000-0000-0000-0000-00000000b001"
planner_id="00000000-0000-0000-0000-00000000b002"
same_role_id="00000000-0000-0000-0000-00000000b003"
conflict_role_id="00000000-0000-0000-0000-00000000b004"
tmpdir="$(mktemp -d)"
session_a_pid=""
session_b_pid=""

cleanup() {
  if [[ -n "$session_a_pid" ]]; then kill "$session_a_pid" 2>/dev/null || true; fi
  if [[ -n "$session_b_pid" ]]; then kill "$session_b_pid" 2>/dev/null || true; fi
  psql_local -c "DELETE FROM auth.users WHERE id IN ('$traveller_id', '$planner_id', '$same_role_id', '$conflict_role_id')" >/dev/null 2>&1 || true
  rm -rf "$tmpdir"
}
trap cleanup EXIT INT TERM

wait_for_query() {
  local app_name="$1"
  local pattern="$2"
  local i
  for i in $(seq 1 100); do
    if [[ "$(psql_local -c "SELECT count(*) FROM pg_stat_activity WHERE application_name = '$app_name' AND state = 'active' AND query LIKE '%$pattern%'")" == "1" ]]; then
      return 0
    fi
    sleep 0.05
  done
  return 1
}

wait_for_lock_wait() {
  local app_name="$1"
  local i
  for i in $(seq 1 100); do
    if [[ "$(psql_local -c "SELECT count(*) FROM pg_stat_activity WHERE application_name = '$app_name' AND state = 'active' AND wait_event_type = 'Lock'")" == "1" ]]; then
      return 0
    fi
    if ! kill -0 "$session_b_pid" 2>/dev/null; then
      return 1
    fi
    sleep 0.05
  done
  return 1
}

prepare_accounts() {
  psql_local >/dev/null <<SQL
DELETE FROM auth.users WHERE id IN ('$traveller_id', '$planner_id', '$same_role_id', '$conflict_role_id');
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES
  ('$traveller_id', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'phase1a-race-traveller@example.invalid', '',
   now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('$planner_id', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'phase1a-race-planner@example.invalid', '',
   now(), '{"provider":"google","providers":["google"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('$same_role_id', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'phase1a-race-same@example.invalid', '',
   now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('$conflict_role_id', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'phase1a-race-conflict@example.invalid', '',
   now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());
SQL

  psql_local >/dev/null <<SQL
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '$traveller_id', true);
SELECT set_config('request.jwt.claims', '{"sub":"$traveller_id","role":"authenticated"}', true);
SELECT public.select_account_type('traveller'::public.account_type);
UPDATE public.profiles SET full_name = 'Race Traveller', phone = '9876543210' WHERE user_id = auth.uid();
UPDATE public.traveller_profiles
SET city = 'Pune', state = 'Maharashtra',
    travel_interests = ARRAY['Adventure']::public.travel_interest[],
    preferred_travel_styles = ARRAY['Comfort']::public.travel_style[]
WHERE user_id = auth.uid();
COMMIT;

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '$planner_id', true);
SELECT set_config('request.jwt.claims', '{"sub":"$planner_id","role":"authenticated"}', true);
SELECT public.select_account_type('planner'::public.account_type);
UPDATE public.profiles SET full_name = 'Race Planner' WHERE user_id = auth.uid();
UPDATE public.planner_profiles
SET business_name = 'Race Travel Co',
    business_description = 'A sufficiently detailed business description for race testing.',
    phone = '9876543210', city = 'Pune', state = 'Maharashtra',
    business_categories = ARRAY['Adventure travel']::public.planner_category[]
WHERE user_id = auth.uid();
COMMIT;
SQL
}

run_race() {
  local label="$1"
  local user_id="$2"
  local table_name="$3"
  local field_name="$4"
  local expected_error="$5"
  local app_a="phase1a-${label}-completion"
  local app_b="phase1a-${label}-clear"
  local a_status
  local b_status
  local final_state

  psql_local >"$tmpdir/$label-a.log" 2>&1 <<SQL &
BEGIN;
SET application_name = '$app_a';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '$user_id', true);
SELECT set_config('request.jwt.claims', '{"sub":"$user_id","role":"authenticated"}', true);
SELECT user_id FROM public.profiles WHERE user_id = auth.uid() FOR UPDATE;
SELECT pg_sleep(3);
SELECT public.complete_onboarding();
COMMIT;
SQL
  session_a_pid=$!

  if ! wait_for_query "$app_a" "pg_sleep"; then
    echo "$label: completion session did not acquire the profile lock" >&2
    return 1
  fi

  psql_local >"$tmpdir/$label-b.log" 2>&1 <<SQL &
BEGIN;
SET application_name = '$app_b';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '$user_id', true);
SELECT set_config('request.jwt.claims', '{"sub":"$user_id","role":"authenticated"}', true);
UPDATE public.$table_name SET $field_name = NULL WHERE user_id = auth.uid();
COMMIT;
SQL
  session_b_pid=$!

  if ! wait_for_lock_wait "$app_b"; then
    echo "$label: clearing session did not block on the profile lock" >&2
    return 1
  fi

  set +e
  wait "$session_a_pid"
  a_status=$?
  wait "$session_b_pid"
  b_status=$?
  set -e
  session_a_pid=""
  session_b_pid=""

  if [[ "$a_status" -ne 0 ]]; then
    cat "$tmpdir/$label-a.log" >&2
    echo "$label: completion session failed" >&2
    return 1
  fi
  if [[ "$b_status" -eq 0 ]] || ! grep -Fq "$expected_error" "$tmpdir/$label-b.log"; then
    cat "$tmpdir/$label-b.log" >&2
    echo "$label: invalidating update was not rejected after completion" >&2
    return 1
  fi

  final_state="$(psql_local -c "SELECT CASE WHEN p.onboarding_status = 'complete' AND d.$field_name IS NOT NULL THEN 'valid' ELSE 'invalid' END FROM public.profiles AS p JOIN public.$table_name AS d USING (user_id) WHERE p.user_id = '$user_id'")"
  if [[ "$final_state" != "valid" ]]; then
    echo "$label: completed profile has invalid required data" >&2
    return 1
  fi
  echo "$label: PASS"
}

run_role_race() {
  local label="$1"
  local user_id="$2"
  local first_role="$3"
  local second_role="$4"
  local expect_success="$5"
  local app_a="phase1a-$label-role-first"
  local app_b="phase1a-$label-role-second"
  local a_status
  local b_status
  local final_role
  local expected_error="Account role has already been selected and cannot be changed"

  psql_local >"$tmpdir/$label-role-a.log" 2>&1 <<SQL &
BEGIN;
SET application_name = '$app_a';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '$user_id', true);
SELECT set_config('request.jwt.claims', '{"sub":"$user_id","role":"authenticated"}', true);
SELECT user_id FROM public.profiles WHERE user_id = auth.uid() FOR UPDATE;
SELECT pg_sleep(3);
SELECT public.select_account_type('$first_role'::public.account_type);
COMMIT;
SQL
  session_a_pid=$!

  if ! wait_for_query "$app_a" "pg_sleep"; then
    echo "$label: first role-selection session did not acquire the profile lock" >&2
    return 1
  fi

  psql_local >"$tmpdir/$label-role-b.log" 2>&1 <<SQL &
BEGIN;
SET application_name = '$app_b';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '$user_id', true);
SELECT set_config('request.jwt.claims', '{"sub":"$user_id","role":"authenticated"}', true);
SELECT public.select_account_type('$second_role'::public.account_type);
COMMIT;
SQL
  session_b_pid=$!

  if ! wait_for_lock_wait "$app_b"; then
    echo "$label: second role-selection session did not wait on the profile lock" >&2
    return 1
  fi

  set +e
  wait "$session_a_pid"
  a_status=$?
  wait "$session_b_pid"
  b_status=$?
  set -e
  session_a_pid=""
  session_b_pid=""

  if [[ "$a_status" -ne 0 ]]; then
    cat "$tmpdir/$label-role-a.log" >&2
    echo "$label: first role-selection session failed" >&2
    return 1
  fi
  if [[ "$expect_success" == "yes" ]]; then
    if [[ "$b_status" -ne 0 ]]; then
      cat "$tmpdir/$label-role-b.log" >&2
      echo "$label: same-role selection was not idempotent" >&2
      return 1
    fi
  elif [[ "$b_status" -eq 0 ]] || ! grep -Fq "$expected_error" "$tmpdir/$label-role-b.log"; then
    cat "$tmpdir/$label-role-b.log" >&2
    echo "$label: conflicting role selection was not rejected" >&2
    return 1
  fi

  final_role="$(psql_local -c "SELECT account_type::text FROM public.profiles WHERE user_id = '$user_id'")"
  if [[ "$final_role" != "$first_role" ]]; then
    echo "$label: profile role is not the first committed choice" >&2
    return 1
  fi
  echo "$label: PASS"
}

prepare_accounts
run_race traveller "$traveller_id" traveller_profiles city "Completed traveller onboarding fields cannot be cleared"
run_race planner "$planner_id" planner_profiles business_name "Completed planner onboarding fields cannot be cleared"
run_role_race same-role "$same_role_id" traveller traveller yes
run_role_race conflicting-role "$conflict_role_id" traveller planner no
echo "PASS: completion, field updates, and role selection serialized in two sessions"
