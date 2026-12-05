-- ============================================================================
-- Encuesta de padres v2 (notas del club, nov-2026). SOLO DATOS.
--
-- Cambios: P1 suma "partidos", P2 sin "no se derrumba...", nuevas secciones
-- de ambiente del equipo (compañerismo, trato, bullying), relación con el
-- entrenador (respeto, ejemplo a seguir) y el club (dirección, qué mejorar,
-- qué más evaluar). La descripción explica la escala 1-5.
--
-- La plantilla no tenía respuestas al aplicarse, así que sus preguntas se
-- reemplazan completas. Si ya hubiera respuestas, el script se detiene sin
-- tocar nada (borrar preguntas respondidas rompería esas respuestas).
-- ============================================================================

do $$
declare
  v_template uuid := '145e71a1-68df-4df7-92f8-03fea099999d';
begin
  if not exists (select 1 from public.survey_templates where id = v_template) then
    raise exception 'No existe la encuesta de padres %', v_template;
  end if;
  if exists (select 1 from public.survey_responses where template_id = v_template) then
    raise exception 'La encuesta de padres ya tiene respuestas: no se reemplazan sus preguntas';
  end if;

  update public.survey_templates
  set description = E'Esta encuesta es confidencial y busca conocer su percepción como padre/madre sobre la experiencia deportiva y emocional de su hijo/a. Sus respuestas nos ayudan a mejorar.\n\n'
    || E'1: Totalmente en desacuerdo o muy insatisfecho. 2: En desacuerdo o insatisfecho. 3: Neutral. 4: De acuerdo o satisfecho. 5: Totalmente de acuerdo o muy satisfecho.'
  where id = v_template;

  delete from public.survey_questions where template_id = v_template;

  insert into public.survey_questions
    (template_id, sort_order, question_text, question_type, options, scale_min, scale_max, is_required, is_active)
  select v_template, q.n, q.texto, q.tipo::public.question_type, q.opciones, q.min, q.max, q.obligatoria, true
  from (values
    -- Experiencia de su hijo/a
    (1, 'Veo a mi hijo/a disfrutando genuinamente mientras practica y en los partidos (sonrisas, gestos positivos).', 'escala', null::jsonb, 1, 5, true),
    (2, 'Mi hijo/a maneja la presión de los torneos de manera saludable.', 'escala', null, 1, 5, true),
    (3, '¿Cómo describiría el lenguaje corporal de su hijo/a cuando el entrenador le da indicaciones? (Ej: abierto/receptivo o cansado/desconectado)', 'texto_libre', null, 1, 5, true),
    (4, 'Noto que mi hijo/a ha mejorado su inteligencia de juego (sabe dónde posicionarse) en comparación al inicio de la temporada.', 'escala', null, 1, 5, true),
    (5, '¿Qué habilidad blanda (no técnica) ha notado que creció en su hijo/a? (Ej: responsabilidad, resiliencia, compañerismo).', 'texto_libre', null, 1, 5, true),
    (6, 'Según lo que observa, ¿en qué aspecto técnico ve mayor margen de mejora?', 'opcion_multiple',
        '["Fuerza en los disparos", "Agilidad y cambios de ritmo", "Juego sin disco / desmarques", "Uso del revés / lado débil"]'::jsonb, 1, 5, true),
    (7, '¿Ha escuchado a su hijo/a quejarse o frustrarse por algún aspecto específico de su rendimiento? Descríbalo brevemente.', 'texto_libre', null, 1, 5, true),
    -- Ambiente del equipo
    (8, 'Mi hijo/a se siente parte del equipo y tiene buena relación con sus compañeros.', 'escala', null, 1, 5, true),
    (9, 'En el equipo hay un trato amable y respetuoso entre los jugadores.', 'escala', null, 1, 5, true),
    (10, '¿Ha notado, o le ha contado su hijo/a, alguna situación de burla, exclusión o bullying en el equipo?', 'opcion_multiple', '["Sí", "No"]'::jsonb, 1, 5, true),
    (11, 'Si respondió "Sí" en la pregunta anterior, cuéntenos brevemente qué pasó (opcional).', 'texto_libre', null, 1, 5, false),
    -- Relación con el entrenador
    (12, 'Siento que el entrenador conoce y entiende a mi hijo/a más allá de lo deportivo.', 'escala', null, 1, 5, true),
    (13, 'Mi hijo/a muestra respeto hacia su entrenador.', 'escala', null, 1, 5, true),
    (14, '¿Su hijo/a ve a su entrenador como un ejemplo a seguir?', 'opcion_multiple', '["Sí", "No", "No estoy seguro/a"]'::jsonb, 1, 5, true),
    (15, '¿Por qué sí o por qué no?', 'texto_libre', null, 1, 5, true),
    -- El club
    (16, 'La comunicación del cuerpo técnico hacia los padres sobre los objetivos y la logística del equipo es clara y constante.', 'escala', null, 1, 5, true),
    (17, 'Siento que el club va por la dirección correcta.', 'escala', null, 1, 5, true),
    (18, '¿Por qué sí o por qué no?', 'texto_libre', null, 1, 5, true),
    (19, '¿En qué otros aspectos cree que deberíamos evaluar a su hijo/a?', 'texto_libre', null, 1, 5, true),
    (20, '¿Qué haría usted para mejorar el club?', 'texto_libre', null, 1, 5, true),
    (21, 'En una escala de 0 a 10, ¿qué tan probable es que recomiende este club a otra familia?', 'escala', null, 0, 10, true),
    (22, 'Si quiere, agregue un breve comentario adicional (opcional).', 'texto_libre', null, 1, 5, false)
  ) as q(n, texto, tipo, opciones, min, max, obligatoria);
end $$;
