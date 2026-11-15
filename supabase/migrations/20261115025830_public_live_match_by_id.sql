-- Vista pública en vivo: acceso a UN partido a la vez.
--
-- Hasta ahora /live/[matchId] leía directo de public_match_summary y
-- public_match_player_stats con la clave anon. Eso funcionaba, pero
-- cualquiera con esa clave (que viaja en el navegador) podía pedir la lista
-- COMPLETA de partidos finalizados y todos los nombres de deportistas con
-- sus estadísticas en una sola consulta, sin dar ningún ID.
--
-- Estas dos funciones exigen el ID del partido y devuelven exactamente lo
-- mismo que las vistas filtradas por ese ID. Esta migración solo AGREGA las
-- funciones (no rompe nada); retirar el acceso directo a las vistas va en
-- una migración aparte, después de desplegar el código que ya usa esto.

create or replace function public.get_public_match_summary(p_match_id uuid)
returns setof public.public_match_summary
language sql
stable
security definer
set search_path = public
as $$
  select * from public.public_match_summary where match_id = p_match_id;
$$;

create or replace function public.get_public_match_player_stats(p_match_id uuid)
returns setof public.public_match_player_stats
language sql
stable
security definer
set search_path = public
as $$
  select * from public.public_match_player_stats where match_id = p_match_id;
$$;

revoke all on function public.get_public_match_summary(uuid) from public;
revoke all on function public.get_public_match_player_stats(uuid) from public;
grant execute on function public.get_public_match_summary(uuid) to anon, authenticated;
grant execute on function public.get_public_match_player_stats(uuid) to anon, authenticated;
