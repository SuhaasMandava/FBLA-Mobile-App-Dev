-- 017_new_code_on_removal.sql
-- From the Nov 28 audit: someone an organizer removed could join again at once with the code they
-- already had. Removing a person now gives the trip a new invite code. Safe to re-run.
--
-- The code changes only when one person removes another. Leaving on your own, deleting your
-- account and deleting the whole trip leave it as it is.

-- SECURITY DEFINER because nobody may write invite_code themselves (004). search_path is pinned
-- so it can't be hijacked.
create or replace function public.new_invite_code_after_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- The same characters the app uses (utils/inviteCode.ts): no 0/O or 1/I/L.
  c_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text;
begin
  if (select auth.uid()) is null or old.user_id = (select auth.uid()) then
    return null;
  end if;

  -- A code another trip already has is refused by the unique index: draw again.
  for attempt in 1..5 loop
    -- The first six bytes of a version 4 UUID are all random.
    v_bytes := uuid_send(gen_random_uuid());
    select string_agg(substr(c_alphabet, 1 + get_byte(v_bytes, i) % length(c_alphabet), 1), '' order by i)
      into v_code
      from generate_series(0, 5) as i;
    begin
      -- While a whole trip is being deleted its row is already gone, so this changes nothing.
      update public.trips set invite_code = v_code where id = old.trip_id;
      return null;
    exception when unique_violation then
      null;
    end;
  end loop;

  -- Better to refuse the removal than to leave the old code working without saying so.
  raise exception 'invite_code_unavailable' using errcode = '23505';
end;
$$;

revoke execute on function public.new_invite_code_after_removal() from public, anon, authenticated;

drop trigger if exists trip_gets_new_code_after_removal on public.trip_members;
create trigger trip_gets_new_code_after_removal
  after delete on public.trip_members
  for each row execute function public.new_invite_code_after_removal();
