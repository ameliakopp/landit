-- CLOCKED (formerly Landit) database setup.
-- Paste this whole file into Supabase → SQL Editor → New query, then click Run.
-- Safe to run more than once.

create table if not exists public.students (
  id          uuid primary key references auth.users (id) on delete cascade,
  first_name  text,
  company     text,
  steps_done  int  not null default 0,
  state       jsonb not null default '{}'::jsonb,  -- the student's full plan and workshop answers
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Only signed-in students can reach the table, and only their own row.
alter table public.students enable row level security;

revoke all on public.students from anon;
grant select, insert, update, delete on public.students to authenticated;

drop policy if exists "Students read own row"   on public.students;
drop policy if exists "Students insert own row" on public.students;
drop policy if exists "Students update own row" on public.students;
drop policy if exists "Students delete own row" on public.students;

create policy "Students read own row" on public.students
  for select to authenticated using ((select auth.uid()) = id);

create policy "Students insert own row" on public.students
  for insert to authenticated with check ((select auth.uid()) = id);

create policy "Students update own row" on public.students
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Students delete own row" on public.students
  for delete to authenticated using ((select auth.uid()) = id);

-- Step-by-step progress columns, so the Table Editor shows each step.
alter table public.students add column if not exists current_step     text;
alter table public.students add column if not exists done_linkedin    boolean not null default false;
alter table public.students add column if not exists done_contacts    boolean not null default false;
alter table public.students add column if not exists done_outreach    boolean not null default false;
alter table public.students add column if not exists done_chat_prep   boolean not null default false;
alter table public.students add column if not exists done_resume      boolean not null default false;
alter table public.students add column if not exists done_interview   boolean not null default false;

-- Help & feedback messages from the ? button. Anyone can send; nobody can read them through the app.
create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind       text,
  message    text not null,
  email      text,
  page       text,
  user_id    uuid,
  agent      text
);
alter table public.feedback enable row level security;
grant insert on public.feedback to anon, authenticated;
drop policy if exists "Anyone can send feedback" on public.feedback;
create policy "Anyone can send feedback" on public.feedback for insert to anon, authenticated with check (true);

-- Invite links: one code per student. The app only reaches these through the functions below.
create table if not exists public.invites (
  code       text primary key check (code ~ '^[a-z0-9]{6,16}$'),
  user_id    uuid references auth.users(id) on delete set null,
  first_name text,
  created_at timestamptz not null default now()
);
create table if not exists public.invite_events (
  id         bigint generated always as identity primary key,
  code       text not null references public.invites(code) on delete cascade,
  kind       text not null check (kind in ('open','start','finish')),
  visitor    text,
  user_id    uuid,
  created_at timestamptz not null default now(),
  unique (code, kind, visitor)
);
alter table public.invites enable row level security;
alter table public.invite_events enable row level security;
revoke all on public.invites, public.invite_events from anon, authenticated;

-- Save a code (or claim it once the student signs in). A signed-in student's code can't be taken by anyone else.
create or replace function public.invite_save(p_code text, p_first text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.invites (code, user_id, first_name)
  values (lower(p_code), auth.uid(), nullif(left(trim(p_first), 40), ''))
  on conflict (code) do update
    set user_id    = coalesce(public.invites.user_id, excluded.user_id),
        first_name = case when public.invites.user_id is null or public.invites.user_id = auth.uid()
                          then coalesce(excluded.first_name, public.invites.first_name)
                          else public.invites.first_name end;
end $$;

-- The invite page shows only the sender's first name.
create or replace function public.invite_name(p_code text)
returns text language sql stable security definer set search_path = public as $$
  select first_name from public.invites where code = lower(p_code);
$$;

-- Someone opened, started or finished from a link. Counted once per browser.
create or replace function public.invite_log(p_code text, p_kind text, p_visitor text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.invites where code = lower(p_code)) then return; end if;
  insert into public.invite_events (code, kind, visitor, user_id)
  values (lower(p_code), p_kind, left(p_visitor, 32), auth.uid())
  on conflict do nothing;
end $$;

-- How many friends opened / started / finished from a link (shown to the sender).
create or replace function public.invite_stats(p_code text)
returns table (opened bigint, started bigint, finished bigint)
language sql stable security definer set search_path = public as $$
  select count(distinct visitor) filter (where kind = 'open'),
         count(distinct visitor) filter (where kind = 'start'),
         count(distinct visitor) filter (where kind = 'finish')
  from public.invite_events where code = lower(p_code);
$$;

revoke all on function public.invite_save(text, text), public.invite_name(text),
  public.invite_log(text, text, text), public.invite_stats(text) from public;
grant execute on function public.invite_save(text, text), public.invite_name(text),
  public.invite_log(text, text, text), public.invite_stats(text) to anon, authenticated;

-- Referrals per student, for you in the Table Editor / SQL editor (not readable from the app).
create or replace view public.invite_counts as
  select i.code, i.user_id, i.first_name,
         count(distinct e.visitor) filter (where e.kind = 'open')   as opened,
         count(distinct e.visitor) filter (where e.kind = 'start')  as started,
         count(distinct e.visitor) filter (where e.kind = 'finish') as finished
  from public.invites i
  left join public.invite_events e on e.code = i.code
  group by i.code, i.user_id, i.first_name;
revoke all on public.invite_counts from anon, authenticated;

-- "Where you stand" on the results page: every student's hirable score as plain numbers (no names, no ids), minus the caller's own.
create or replace function public.score_spread()
returns int[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(round((state->'results'->'arch'->>'score')::numeric)::int), '{}')
  from public.students
  where (state->'results'->'arch'->>'score') ~ '^[0-9]+(\.[0-9]+)?$'
    and id is distinct from auth.uid();
$$;
revoke all on function public.score_spread() from public, anon;
grant execute on function public.score_spread() to authenticated;
