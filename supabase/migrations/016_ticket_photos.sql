-- 016_ticket_photos.sql
-- One photo per ticket (a boarding pass, a QR code), kept in Supabase Storage.
-- Safe to re-run.
--
-- The bucket is private. Files are named <trip id>/<ticket id>/<file name>, and
-- the rules follow the ticket's (015): everyone on the trip can view a photo;
-- whoever added the ticket, or an organizer, can add or remove it.
-- ---------------------------------------------------------------------------
-- Where the ticket's photo is
-- ---------------------------------------------------------------------------
alter table public.tickets add column if not exists photo_path text;
-- A ticket may only point into its own folder.
alter table public.tickets drop constraint if exists tickets_photo_path_own;
alter table public.tickets
  add constraint tickets_photo_path_own
  check (
    photo_path is null
    or (char_length(photo_path) <= 200 and photo_path like trip_id::text || '/' || id::text || '/%')
  );
grant update (photo_path) on public.tickets to authenticated;

-- ---------------------------------------------------------------------------
-- The bucket: private, images only, 5 MB each (models/TicketPhoto.ts matches)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ticket-photos', 'ticket-photos', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Access control (Row Level Security is already on for storage.objects)
-- ---------------------------------------------------------------------------
-- Names are compared as text, so an oddly named file matches nothing instead of
-- failing a cast.
drop policy if exists "Members can view their trip's ticket photos" on storage.objects;
create policy "Members can view their trip's ticket photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'ticket-photos'
    and exists (
      select 1 from public.trip_members m
      where m.trip_id::text = split_part(objects.name, '/', 1) and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "Ticket authors and organizers can add its photo" on storage.objects;
create policy "Ticket authors and organizers can add its photo"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'ticket-photos'
    and exists (
      select 1 from public.tickets t
      where t.trip_id::text = split_part(objects.name, '/', 1)
        and t.id::text = split_part(objects.name, '/', 2)
        and public.is_trip_member(t.trip_id)
        and (t.created_by = (select auth.uid()) or public.is_trip_organizer(t.trip_id))
    )
  );

-- Removing also covers tidying up: once a ticket is gone, anyone on the trip may
-- clear its photo, so none is left behind.
drop policy if exists "Ticket authors and organizers can remove its photo" on storage.objects;
create policy "Ticket authors and organizers can remove its photo"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'ticket-photos'
    and exists (
      select 1 from public.trip_members m
      where m.trip_id::text = split_part(objects.name, '/', 1) and m.user_id = (select auth.uid())
    )
    and not exists (
      select 1 from public.tickets t
      where t.id::text = split_part(objects.name, '/', 2)
        and t.created_by is distinct from (select auth.uid())
        and not public.is_trip_organizer(t.trip_id)
    )
  );
