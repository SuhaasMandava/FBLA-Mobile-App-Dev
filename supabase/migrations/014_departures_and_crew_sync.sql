-- 014_departures_and_crew_sync.sql
-- Fixes from the Nov 28 audit, all about people leaving. Safe to re-run.
--   1. Deleting an account no longer fails for someone who ticked off a checklist item.
--   2. A debt with someone who has left a trip can still be marked as paid.
--   3. The trip can still show that person's name next to the money.
--   4. Joins, removals and trip edits reach the other phones live.

-- ---------------------------------------------------------------------------
-- 1. Let "done by" be cleared when that account is deleted
-- ---------------------------------------------------------------------------
-- Same rules as 006_checklist.sql with one change. Deleting a profile sets
-- completed_by to null (on delete set null); the old function put the id back,
-- which broke the foreign key and so blocked the whole account deletion. People
-- still can't edit completed_by themselves: they have no UPDATE grant on it.
create or replace function public.check_checklist_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.assigned_to is not null
     and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to)
     and not exists (
       select 1 from public.trip_members
       where trip_id = new.trip_id and user_id = new.assigned_to
     ) then
    raise exception 'assignee_not_member' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' or new.done is distinct from old.done then
    if new.done then
      new.completed_by := (select auth.uid());
      new.completed_at := now();
    else
      new.completed_by := null;
      new.completed_at := null;
    end if;
  else
    if new.completed_by is not null then
      new.completed_by := old.completed_by;
    end if;
    new.completed_at := old.completed_at;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Payments may involve someone who left, if they are part of the trip's money
-- ---------------------------------------------------------------------------
-- Each person must be on the trip now, or appear in one of its expenses or
-- payments. Who may record a payment is unchanged (011: a current member who
-- was paid, or an organizer).
create or replace function public.check_settlement_members()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_person uuid;
begin
  foreach v_person in array array[new.from_user, new.to_user] loop
    if not exists (
         select 1 from public.trip_members
         where trip_id = new.trip_id and user_id = v_person
       )
       and not exists (
         select 1 from public.expenses
         where trip_id = new.trip_id and (paid_by = v_person or splits ? v_person::text)
       )
       and not exists (
         select 1 from public.settlements
         where trip_id = new.trip_id and (from_user = v_person or to_user = v_person)
       ) then
      raise exception 'settlement_member_not_on_trip' using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Names of people who left but are still part of a trip's money
-- ---------------------------------------------------------------------------
-- Profiles are readable only between people who share a trip (004), so this
-- returns just the name, only for trips the caller is on, and only for people
-- who appear in that trip's expenses or payments.
create or replace function public.former_trip_members()
returns table (trip_id uuid, user_id uuid, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select tm.trip_id from public.trip_members tm where tm.user_id = (select auth.uid())
  ),
  ledger as (
    select e.trip_id, e.paid_by as person
      from public.expenses e join mine on mine.trip_id = e.trip_id
    union
    select e.trip_id, p.id
      from public.expenses e
      join mine on mine.trip_id = e.trip_id
      cross join lateral jsonb_object_keys(
        case when jsonb_typeof(e.splits) = 'object' then e.splits else '{}'::jsonb end
      ) as k(person_text)
      join public.profiles p on p.id::text = k.person_text
    union
    select s.trip_id, s.from_user
      from public.settlements s join mine on mine.trip_id = s.trip_id
    union
    select s.trip_id, s.to_user
      from public.settlements s join mine on mine.trip_id = s.trip_id
  )
  select l.trip_id, p.id, p.display_name
  from ledger l
  join public.profiles p on p.id = l.person
  where not exists (
    select 1 from public.trip_members m where m.trip_id = l.trip_id and m.user_id = l.person
  );
$$;

revoke all on function public.former_trip_members() from public, anon;
grant execute on function public.former_trip_members() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Live updates for trips and their members (see 009_live_sync.sql)
-- ---------------------------------------------------------------------------
do $$
declare
  v_table text;
begin
  foreach v_table in array array['trips', 'trip_members'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;
