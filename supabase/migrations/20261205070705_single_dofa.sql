-- ============================================================================
-- Un solo DOFA por evaluación (antes: uno de hockey en línea y otro de hockey
-- en hielo, ambos siempre visibles). Se quita la columna "sport" de
-- evaluation_dofa y evaluation_goalie_dofa y la unicidad vuelve a ser por
-- reporte + cuadrante/sub-área (campo) o reporte + ítem (portero).
--
-- Al aplicarse no había ninguna fila en esas tablas (0 evaluaciones); si las
-- hubiera, el script se detiene sin cambiar nada para no perder notas.
-- ============================================================================

do $$
begin
  if exists (select 1 from public.evaluation_dofa) or exists (select 1 from public.evaluation_goalie_dofa) then
    raise exception 'Hay DOFA guardados: no se elimina la columna sport sin migrar esos datos primero';
  end if;
end $$;

alter table public.evaluation_dofa drop constraint evaluation_dofa_report_id_sport_quadrant_subarea_key;
alter table public.evaluation_dofa drop column sport;
alter table public.evaluation_dofa
  add constraint evaluation_dofa_report_id_quadrant_subarea_key unique (report_id, quadrant, subarea);

alter table public.evaluation_goalie_dofa drop constraint evaluation_goalie_dofa_report_id_sport_item_key;
alter table public.evaluation_goalie_dofa drop column sport;
alter table public.evaluation_goalie_dofa
  add constraint evaluation_goalie_dofa_report_id_item_key unique (report_id, item);
