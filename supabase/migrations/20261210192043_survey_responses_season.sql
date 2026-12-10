-- Encuestas por temporada: cada persona puede responder la misma encuesta
-- una vez por semestre ("2026-1" = ene-jun, "2026-2" = jul-dic, hora de
-- Colombia). Las respuestas anteriores quedan guardadas con su semestre.

create or replace function public.season_of(ts timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(ts at time zone 'America/Bogota', 'YYYY')
    || '-'
    || case when extract(month from ts at time zone 'America/Bogota') <= 6 then '1' else '2' end
$$;

alter table public.survey_responses add column season text;

update public.survey_responses set season = public.season_of(submitted_at) where season is null;

alter table public.survey_responses
  alter column season set not null,
  add constraint survey_responses_season_format check (season ~ '^\d{4}-[12]$');

-- La temporada la pone siempre la base de datos, según la fecha de envío:
-- el cliente no puede elegirla (así nadie responde dos veces en el mismo
-- semestre mandando otra temporada).
create or replace function public.survey_responses_set_season()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Al crear, la fecha de envío también la pone la base de datos (si no,
  -- mandar una fecha vieja permitiría responder dos veces).
  -- Al editar, no se puede cambiar.
  if tg_op = 'INSERT' then
    new.submitted_at := now();
  else
    new.submitted_at := old.submitted_at;
  end if;
  new.season := public.season_of(new.submitted_at);
  return new;
end;
$$;

create trigger trg_survey_responses_set_season
  before insert or update on public.survey_responses
  for each row execute function public.survey_responses_set_season();

alter table public.survey_responses drop constraint survey_responses_template_id_user_id_key;
alter table public.survey_responses
  add constraint survey_responses_template_user_season_key unique (template_id, user_id, season);
