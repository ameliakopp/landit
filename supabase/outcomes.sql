-- Outcome learning: what really happened to students, used to check and tune the hirable score.
-- Run once in the Supabase SQL editor (safe to re-run). No names or emails: each browser gets a random id.

create table if not exists public.outcome_snaps (
  id         bigint generated always as identity primary key,
  sid        text not null check (sid ~ '^[a-z0-9]{8,32}$'),
  kind       text not null check (kind in ('quiz','recal','retake')),
  score      int  check (score between 0 and 100),
  cla        int  check (cla between 0 and 100),
  art        int  check (art between 0 and 100),
  str        int  check (str between 0 and 100),
  net        int  check (net between 0 and 100),
  field      text,
  role       text,
  apps       text,   -- applications sent in the last month (the quiz's own buckets)
  replies    text,   -- interviews from them
  created_at timestamptz not null default now()
);
create index if not exists outcome_snaps_sid on public.outcome_snaps (sid, created_at desc);
alter table public.outcome_snaps enable row level security;
revoke all on public.outcome_snaps from anon, authenticated;

-- The app writes through this function only (values are clamped and trimmed here).
create or replace function public.outcome_log(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.outcome_snaps (sid, kind, score, cla, art, str, net, field, role, apps, replies)
  values (left(p->>'sid', 32), p->>'kind',
          least(100, greatest(0, (p->>'score')::int)), least(100, greatest(0, (p->>'cla')::int)),
          least(100, greatest(0, (p->>'art')::int)),   least(100, greatest(0, (p->>'str')::int)),
          least(100, greatest(0, (p->>'net')::int)),
          left(p->>'field', 40), left(p->>'role', 80), left(p->>'apps', 8), left(p->>'replies', 8));
end $$;

-- What the app reads back: per score band, how often people who applied got an interview, and how much
-- higher each area scored for people who got interviews than for people who didn't (the "lift").
-- Uses each student's latest snapshot that has applications. Small groups are hidden by the app, not here.
create or replace function public.outcome_calibration()
returns jsonb language sql stable security definer set search_path = public as $$
  with latest as (
    select distinct on (sid) * from public.outcome_snaps
    where apps is not null and apps <> '0'
    order by sid, created_at desc
  ), t as (
    select *, (replies is not null and replies <> '0') as got from latest
  )
  select jsonb_build_object(
    'n', (select count(*) from t),
    'bands', (select coalesce(jsonb_agg(b order by lo), '[]'::jsonb) from (
        select (score / 20) * 20 as lo, count(*) as n, round(avg(got::int)::numeric, 3) as rate
        from t group by score / 20) b),
    'lift', (select jsonb_build_object(
        'cla', round(((avg(cla) filter (where got)) - (avg(cla) filter (where not got)))::numeric / 100, 3),
        'art', round(((avg(art) filter (where got)) - (avg(art) filter (where not got)))::numeric / 100, 3),
        'str', round(((avg(str) filter (where got)) - (avg(str) filter (where not got)))::numeric / 100, 3),
        'net', round(((avg(net) filter (where got)) - (avg(net) filter (where not got)))::numeric / 100, 3)) from t));
$$;

revoke all on function public.outcome_log(jsonb), public.outcome_calibration() from public;
grant execute on function public.outcome_log(jsonb), public.outcome_calibration() to anon, authenticated;
