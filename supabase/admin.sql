-- Admin view: lets the people listed in public.admins read every student's quiz answers and results
-- (the "Students" page on the dev page, #dev-students). Paste into Supabase → SQL Editor → Run. Safe to re-run.
--
-- Then add yourself (use the email you sign in to Hirable with):
--   insert into public.admins (email) values ('you@example.com') on conflict do nothing;

create table if not exists public.admins (
  email      text primary key,
  created_at timestamptz not null default now()
);
-- Nobody can read or change this list through the app. Edit it here in the SQL editor.
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- true when the signed-in user is an admin
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- Every student with an account: their email, name, saved state (answers + results) and dates.
-- Plus how many people finished the hirable quiz without an account (no names: random browser ids).
create or replace function public.admin_responses()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare anon int := 0;
begin
  if not public.is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  -- outcome_snaps comes from supabase/outcomes.sql, which is optional
  if to_regclass('public.outcome_snaps') is not null then
    execute 'select count(distinct sid) from public.outcome_snaps where kind = ''quiz''' into anon;
  end if;
  return jsonb_build_object(
    'students', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'email', u.email, 'first_name', s.first_name,
               'created_at', s.created_at, 'updated_at', s.updated_at, 'state', s.state)
             order by s.updated_at desc)
      from public.students s left join auth.users u on u.id = s.id), '[]'::jsonb),
    'anon_finished', anon
  );
end $$;

revoke all on function public.is_admin(), public.admin_responses() from public, anon;
grant execute on function public.is_admin(), public.admin_responses() to authenticated;
