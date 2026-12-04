-- ============================================================================
-- Plantilla de evaluación v2 (jugador de campo) -- "Formato base" del club:
-- 8 variables (6 de Técnica + 2 de Táctica / Hockey Sense), 45 ítems, escala
-- 1-5 y promedio por variable (lo que la app ya calcula por bloque).
--
-- SOLO DATOS: no cambia tablas ni código. Reutiliza los 8 bloques existentes
-- (renombrados y reordenados) y sus ítems; lo que sale del modelo se
-- DESACTIVA (is_active = false), no se borra -- se puede reactivar desde
-- Admin -> Plantilla de evaluación. Al aplicarse había 0 evaluation_reports.
-- Los bloques de portero no se tocan.
-- ============================================================================

-- 1) Bloques: nombre y orden nuevos
update public.evaluation_blocks b
set label = v.label, sort_order = v.sort_order, is_active = true
from (values
  ('patin',           'Técnica – Patín',                       1),
  ('velocidad',       'Técnica – Velocidad',                   2),
  ('control_puck',    'Técnica – Control de puck',             3),
  ('pases',           'Técnica – Pases',                       4),
  ('disparos',        'Técnica – Disparos',                    5),
  ('contacto_cuerpo', 'Técnica – Defensivo',                   6),
  ('ataque',          'Táctica – Hockey Sense – Ofensivo',     7),
  ('defensa',         'Táctica – Hockey Sense – Defensivo',    8)
) as v(key, label, sort_order)
where b.key = v.key;

-- 2) Ítems: crea los nuevos y actualiza nombre/orden de los que se mantienen
insert into public.evaluation_items (block_id, key, label, sort_order, is_active)
select b.id, i.key, i.label, i.sort_order, true
from public.evaluation_blocks b
join (values
  ('patin', 'freno_controlado', 'Freno controlado a dos pies y a un pie, frontal y atrás', 1),
  ('patin', 'giros_controlados', 'Giros controlados', 2),
  ('patin', 'crossover_frontal_atras', 'Crossover frontal y atrás', 3),
  ('patin', 'patinaje_atras', 'Patinaje hacia atrás', 4),
  ('patin', 'pivots_frente_atras', 'Pivots hacia el frente y hacia atrás', 5),
  ('patin', 'aceleracion_cambios_ritmo', 'Aceleración y cambios de ritmo', 6),
  ('patin', 'centro_gravedad', 'Maneja centro de gravedad', 7),

  ('velocidad', 'arranques', 'Arranques (frontales, crossovers, de espalda)', 1),
  ('velocidad', 'zig_zag', 'Velocidad zig-zag', 2),
  ('velocidad', 'one_lap', 'Velocidad one lap', 3),
  ('velocidad', 'cuarenta_metros', 'Velocidad 40 mts lineales', 4),

  ('control_puck', 'stickhandling', 'Stickhandling (lateral, diagonal, adelante-atrás, toe drag)', 1),
  ('control_puck', 'puck_protection', 'Puck protection', 2),
  ('control_puck', 'acelerar_puck_una_mano', 'Acelerar con el puck', 3),
  ('control_puck', 'control_disco_velocidad', 'Control de disco en velocidad (de frente, de espaldas)', 4),
  ('control_puck', 'cabeza_arriba', 'Capacidad para jugar con la cabeza arriba', 5),

  ('pases', 'forehand', 'Pase de forehand', 1),
  ('pases', 'backhand', 'Pase de backhand', 2),
  ('pases', 'saucer', 'Saucer (backhand-forehand)', 3),
  ('pases', 'recepcion_pase', 'Correcta recepción del pase (amortiguar, con el patín)', 4),
  ('pases', 'pases_largos', 'Pases largos', 5),
  ('pases', 'give_and_go', 'Give and go', 6),
  ('pases', 'pases_lado_a_lado', 'Pases lado a lado', 7),

  ('disparos', 'wrist_shot', 'Wrist shot', 1),
  ('disparos', 'backhand_shot', 'Disparo de backhand', 2),
  ('disparos', 'deflect_tipping', 'Deflect y tipping', 3),
  ('disparos', 'snap_shot', 'Snap shot', 4),
  ('disparos', 'slap_shot', 'Slap shot', 5),
  ('disparos', 'one_timer', 'One timer', 6),

  ('contacto_cuerpo', 'control_gap', 'Control del gap', 1),
  ('contacto_cuerpo', 'stick_on_puck', 'Stick on puck', 2),
  ('contacto_cuerpo', 'amarrar_bandas', 'Amarrar en las bandas', 3),
  ('contacto_cuerpo', 'estabilidad_contacto', 'Estabilidad al recibir contacto con el cuerpo', 4),

  ('ataque', 'lee_situaciones_juego', 'Lee bien las situaciones de juego', 1),
  ('ataque', 'ventajas_numericas', 'Maneja bien las ventajas numéricas', 2),
  ('ataque', 'lee_oportunidades', 'Lee bien las oportunidades', 3),
  ('ataque', 'acciones_oportunidades', 'Toma acciones frente a las oportunidades detectadas', 4),
  ('ataque', 'donde_debe_estar', 'Está siempre donde debe estar', 5),
  ('ataque', 'ocupar_espacios', 'Ocupar espacios vacíos', 6),

  ('defensa', 'marcas', 'Marcas', 1),
  ('defensa', 'evitar_pases_cruzados', 'Evitar pases cruzados', 2),
  ('defensa', 'salir_presion', 'Salir de la presión', 3),
  ('defensa', 'lee_situaciones_juego_def', 'Lee bien las situaciones de juego', 4),
  ('defensa', 'desventajas_numericas', 'Maneja bien las desventajas numéricas', 5),
  ('defensa', 'anticipa_movimiento', 'Anticipa el movimiento de los contrincantes para no perder marcas', 6)
) as i(block_key, key, label, sort_order) on i.block_key = b.key
on conflict (block_id, key) do update
  set label = excluded.label, sort_order = excluded.sort_order, is_active = true;

-- 3) Ítems que ya no forman parte del modelo (o que se movieron de bloque):
--    se desactivan, no se borran.
update public.evaluation_items it
set is_active = false
from public.evaluation_blocks b
where it.block_id = b.id
  and (b.key, it.key) in (
    ('contacto_cuerpo', 'stick_lift'),
    ('ataque', 'pases_largos'),
    ('ataque', 'give_and_go'),
    ('ataque', 'pases_cruzados_ataque'),
    ('defensa', 'control_gap')
  );
