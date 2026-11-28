-- 015_tickets.sql
-- Tickets and bookings the group wants close at hand: flights, trains, park
-- passes, shows. Safe to re-run.
--
-- Who may do what, in line with 004 and 006: only people on the trip see its
-- tickets (confirmation codes included). Any member adds one, as themselves.
-- Whoever added it, or an organizer, can change or delete it.
-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  -- Rules matching models/TicketForm.ts.
  title text not null check (char_length(btrim(title)) between 1 and 80),
  kind text not null default 'other'
    check (kind in ('flight', 'transit', 'attraction', 'event', 'other')),
  day date not null,
  time time,
  location text check (location is null or char_length(location) <= 120),
  confirmation_code text check (confirmation_code is null or char_length(confirmation_code) <= 40),
  seat text check (seat is null or char_length(seat) <= 40),
  notes text check (notes is null or char_length(notes) <= 500),
  -- Whose ticket it is; null means the whole group.
  holder_id uuid references public.profiles (id) on delete set null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists tickets_trip_day_idx on public.tickets (trip_id, day, time);

-- ---------------------------------------------------------------------------
-- The holder is on the trip, and the date is near it
-- ---------------------------------------------------------------------------
-- Travel days count: up to 7 days either side of the trip. Each rule is checked
-- only when its value is set or changed, so a ticket stays editable after
-- someone leaves or the trip's dates move. SECURITY INVOKER (the default): the
-- caller is a member, so the trip and roster are readable.
create or replace function public.check_ticket()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_start date;
  v_end date;
begin
  if new.holder_id is not null
     and (tg_op = 'INSERT' or new.holder_id is distinct from old.holder_id)
     and not exists (
       select 1 from public.trip_members
       where trip_id = new.trip_id and user_id = new.holder_id
     ) then
    raise exception 'ticket_holder_not_member' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' or new.day is distinct from old.day then
    select start_date, end_date into v_start, v_end
    from public.trips
    where id = new.trip_id;
    if v_start is not null and (new.day < v_start - 7 or new.day > v_end + 7) then
      raise exception 'ticket_day_outside_trip' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists ticket_valid on public.tickets;
create trigger ticket_valid
  before insert or update on public.tickets
  for each row execute function public.check_ticket();

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------
alter table public.tickets enable row level security;
revoke all on public.tickets from anon;
revoke update on public.tickets from authenticated;
grant update (title, kind, day, time, location, confirmation_code, seat, notes, holder_id)
  on public.tickets to authenticated;

drop policy if exists "Members can read their trip's tickets" on public.tickets;
create policy "Members can read their trip's tickets"
  on public.tickets for select to authenticated
  using (public.is_trip_member(trip_id));

drop policy if exists "Members can add tickets as themselves" on public.tickets;
create policy "Members can add tickets as themselves"
  on public.tickets for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = (select auth.uid()));

drop policy if exists "Authors and organizers can edit tickets" on public.tickets;
create policy "Authors and organizers can edit tickets"
  on public.tickets for update to authenticated
  using (
    public.is_trip_member(trip_id)
    and (created_by = (select auth.uid()) or public.is_trip_organizer(trip_id))
  )
  with check (
    public.is_trip_member(trip_id)
    and (created_by = (select auth.uid()) or public.is_trip_organizer(trip_id))
  );

drop policy if exists "Authors and organizers can delete tickets" on public.tickets;
create policy "Authors and organizers can delete tickets"
  on public.tickets for delete to authenticated
  using (
    public.is_trip_member(trip_id)
    and (created_by = (select auth.uid()) or public.is_trip_organizer(trip_id))
  );

-- ---------------------------------------------------------------------------
-- Live updates (see 009_live_sync.sql)
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tickets'
  ) then
    alter publication supabase_realtime add table public.tickets;
  end if;
end;
$$;
