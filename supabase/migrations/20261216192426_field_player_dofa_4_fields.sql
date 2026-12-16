-- ============================================================================
-- DOFA de jugador de campo: de 4 cuadrantes × 6 áreas (24 campos, en
-- evaluation_dofa) a los mismos 4 campos de texto del portero (en
-- evaluation_goalie_dofa, que pasa a ser la tabla del DOFA de todos).
--
-- Los textos ya guardados se pasan así, cada uno con su área al inicio y en
-- el orden del formulario anterior:
--   Fortalezas    -> Fortalezas
--   Oportunidades -> Oportunidades de mejora
-- Al aplicarse solo había textos en esos dos cuadrantes; si hubiera en
-- Debilidades o Amenazas el script se detiene sin cambiar nada.
-- Las filas de evaluation_dofa NO se borran (quedan como respaldo).
-- ============================================================================

do $$
begin
  if exists (
    select 1 from public.evaluation_dofa
    where quadrant::text in ('debilidades', 'amenazas') and coalesce(trim(notes), '') <> ''
  ) then
    raise exception 'Hay textos en Debilidades o Amenazas: definir a qué campo pasan antes de migrar';
  end if;
  if exists (
    select 1 from public.evaluation_goalie_dofa g
    where g.report_id in (select report_id from public.evaluation_dofa where coalesce(trim(notes), '') <> '')
  ) then
    raise exception 'Un reporte ya tiene DOFA de 4 campos: no se sobreescribe';
  end if;
end $$;

insert into public.evaluation_goalie_dofa (report_id, item, notes)
select
  d.report_id,
  (case d.quadrant::text when 'fortalezas' then 'fortalezas' else 'oportunidades_mejora' end)::public.dofa_goalie_item,
  string_agg(
    (case d.subarea::text
      when 'defensivo' then 'Defensivo'
      when 'ofensivo' then 'Ofensivo'
      when 'general' then 'General'
      when 'trabajo_equipo' then 'Trabajo en equipo'
      when 'comunicacion' then 'Comunicación'
      when 'autoconfianza' then 'Autoconfianza'
      else d.subarea::text
    end) || ': ' || trim(d.notes),
    E'\n\n'
    order by array_position(
      array['defensivo', 'ofensivo', 'general', 'trabajo_equipo', 'comunicacion', 'autoconfianza'],
      d.subarea::text
    )
  )
from public.evaluation_dofa d
where d.quadrant::text in ('fortalezas', 'oportunidades') and coalesce(trim(d.notes), '') <> ''
group by d.report_id, d.quadrant;

comment on table public.evaluation_goalie_dofa is
  'DOFA de la evaluación (4 campos de texto) para porteros y jugadores de campo. evaluation_dofa ya no se usa.';
