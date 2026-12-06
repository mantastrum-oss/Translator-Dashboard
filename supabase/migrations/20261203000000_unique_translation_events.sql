-- The bot resends an event when the API answers slowly, which stored copies.
-- Keep the first copy of each event, then make further copies impossible.
delete from public.translation_events as extra
using public.translation_events as kept
where extra.user_id = kept.user_id
  and extra.created_at = kept.created_at
  and extra.id > kept.id;

create unique index if not exists translation_events_user_id_created_at_key
on public.translation_events (user_id, created_at);
