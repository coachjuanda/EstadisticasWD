-- ============================================================================
-- must_change_password: fuerza que la persona cambie su contraseña en su
-- próximo login antes de poder usar el resto de la app (queda bloqueada en
-- /cambiar-clave hasta que lo haga). Se activa cuando el admin le asigna una
-- contraseña que no eligió ella misma -- primero, el reseteo masivo a una
-- clave compartida temporal.
--
-- Sin policy de self-update en people (ver 20260828000039_people_memberships:
-- "el único self-update real pasa por funciones puntuales, no por UPDATE
-- directo"), así que limpiar este campo tras un cambio de contraseña exitoso
-- pasa por el service role (mismo patrón que /api/login ya usa para leer
-- people bypassing RLS) -- ver app/cambiar-clave/actions.ts, acotado a
-- limpiar únicamente el id de la sesión ya autenticada, nunca uno arbitrario.
-- ============================================================================

alter table public.people
  add column must_change_password boolean not null default false;
