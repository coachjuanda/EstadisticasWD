-- Segunda mitad de 20261115025830_public_live_match_by_id: ya desplegado el
-- código de /live/[matchId] que usa get_public_match_summary /
-- get_public_match_player_stats, se retira el acceso directo a las vistas.
-- Sin esto, la clave anon (pública, viaja en el navegador) permitía listar
-- todos los partidos y todos los nombres de deportistas con sus
-- estadísticas en una sola consulta. Las funciones son SECURITY DEFINER y
-- siguen leyendo las vistas como su dueño, filtrando siempre por un ID.

revoke all on public.public_match_summary from anon, authenticated;
revoke all on public.public_match_player_stats from anon, authenticated;
