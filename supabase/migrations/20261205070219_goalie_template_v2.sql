-- ============================================================================
-- Plantilla de evaluación de porteros v2 (notas del club). SOLO DATOS.
-- Renombra ítems (sin los paréntesis en inglés), cambia "Manejo de rebote"
-- a plural y mueve "Cobertura de la parte baja del arco (5-hole)" de
-- "Juego con el stick" a "Atajadas". Al aplicarse había 0 evaluaciones.
-- ============================================================================

update public.evaluation_blocks set label = 'Manejo de rebotes' where key = 'portero_manejo_rebote';

update public.evaluation_items i
set label = v.label
from public.evaluation_blocks b,
  (values
    ('portero_posicionamiento', 'angulo_juego', 'Ángulos de juego'),
    ('portero_posicionamiento', 'profundidad_arco', 'Profundidad en el arco'),
    ('portero_posicionamiento', 'desplazamiento_lateral', 'Desplazamiento lateral'),
    ('portero_atajadas', 'atajada_cuerpo_pads', 'Atajada con el cuerpo'),
    ('portero_atajadas', 'butterfly', 'Mariposa'),
    ('portero_atajadas', 'atajada_baja_paddle', 'Atajadas bajas con el palo'),
    ('portero_manejo_rebote', 'control_rebote', 'Control de rebotes'),
    ('portero_manejo_rebote', 'cubrir_disco', 'Cubrir el disco (sentido de urgencia)'),
    ('portero_juego_stick', 'pases_breakout', 'Pases con el stick')
  ) as v(block_key, item_key, label)
where i.block_id = b.id and b.key = v.block_key and i.key = v.item_key;

-- Cobertura de la parte baja: pasa al final de "Atajadas".
update public.evaluation_items i
set block_id = (select id from public.evaluation_blocks where key = 'portero_atajadas'),
    sort_order = 7
from public.evaluation_blocks b
where i.block_id = b.id and b.key = 'portero_juego_stick' and i.key = 'cobertura_5_hole';
