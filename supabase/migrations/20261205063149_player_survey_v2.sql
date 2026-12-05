-- ============================================================================
-- Encuesta de jugadores v2 (notas del club, nov-2026). SOLO DATOS.
--
-- Esta encuesta YA tiene respuestas, así que las 10 preguntas existentes se
-- conservan (mismo id y mismo texto, para que las respuestas guardadas sigan
-- significando lo mismo): solo se reordenan y dos ganan una opción
-- ("Otra" y "Hockey IQ / toma de decisiones"). Se agregan 10 preguntas nuevas
-- (ambiente, entrenador, club). Total: 20.
--
-- Antes de tocar nada verifica que las 10 preguntas actuales son las
-- esperadas (texto + orden); si no, se detiene sin cambios.
-- ============================================================================

do $$
declare
  v_template uuid := '0402be45-a294-43af-8099-4458d5735c32';
  v_matches int;
begin
  -- Orden actual -> orden nuevo, identificando cada pregunta por su texto.
  create temp table map (old_n int, new_n int, prefix text, add_option text) on commit drop;
  insert into map values
    (1, 1, 'Llego al entrenamiento con energía', null),
    (2, 2, 'Cuando cometo un error en un torneo', null),
    (3, 3, '¿Qué emoción predomina en ti', 'Otra'),
    (4, 5, 'Me siento cómodo/a expresando mis emociones', null),
    (5, 6, 'Siento que mi toma de decisiones', null),
    (6, 7, 'Entiendo claramente qué espera de mí', null),
    (7, 8, '¿Cuál crees que es tu mayor prioridad', 'Hockey IQ / toma de decisiones'),
    (8, 9, 'Escribe una acción concreta', null),
    (9, 15, 'Como equipo, necesitamos trabajar más', null),
    (10, 16, '¿Qué extrañas del equipo', null);

  select count(*) into v_matches
  from public.survey_questions q join map m on m.old_n = q.sort_order and q.question_text like m.prefix || '%'
  where q.template_id = v_template;

  if v_matches <> 10 or (select count(*) from public.survey_questions where template_id = v_template) <> 10 then
    raise exception 'La encuesta de jugadores no tiene las 10 preguntas esperadas (coinciden %): no se cambia nada', v_matches;
  end if;

  -- Reordenar (y sumar opción) en un solo UPDATE, sin choques de orden.
  update public.survey_questions q
  set sort_order = m.new_n,
      options = case
        when m.add_option is not null and not (q.options ? m.add_option) then q.options || to_jsonb(m.add_option)
        else q.options
      end
  from map m
  where q.template_id = v_template and m.old_n = q.sort_order and q.question_text like m.prefix || '%';

  insert into public.survey_questions
    (template_id, sort_order, question_text, question_type, options, scale_min, scale_max, is_required, is_active)
  select v_template, n.n, n.texto, n.tipo::public.question_type, n.opciones, 1, 5, n.obligatoria, true
  from (values
    (4, 'Si elegiste "Otra" en la pregunta anterior, ¿cuál?', 'texto_libre', null::jsonb, false),
    (10, 'Me siento parte del equipo y tengo buena relación con mis compañeros.', 'escala', null, true),
    (11, 'En el equipo nos tratamos con respeto y amabilidad.', 'escala', null, true),
    (12, 'Tengo una buena relación con mi entrenador.', 'escala', null, true),
    (13, '¿Ves a tu entrenador como un ejemplo a seguir?', 'opcion_multiple', '["Sí", "No", "No estoy seguro/a"]'::jsonb, true),
    (14, '¿Por qué sí o por qué no?', 'texto_libre', null, true),
    (17, 'Siento que el club va por la dirección correcta.', 'escala', null, true),
    (18, '¿Por qué sí o por qué no?', 'texto_libre', null, true),
    (19, '¿En qué otras cosas crees que debemos evaluar el programa?', 'texto_libre', null, true),
    (20, '¿Qué harías tú para mejorar el club?', 'texto_libre', null, true)
  ) as n(n, texto, tipo, opciones, obligatoria);
end $$;
