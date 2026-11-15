# Análisis de la app Hockey.One / Wild Dogs — 14 nov 2026

Estado del repositorio al retomar el trabajo, tras ~2 meses sin commits (último commit: 6 sep 2026, `923741b`).

## 1. Resumen ejecutivo

| Área | Estado |
|---|---|
| Build de producción (`next build`) | ✅ Compila sin errores |
| TypeScript (`tsc --noEmit`) | ✅ 0 errores |
| Lint (`eslint`) | ✅ 0 errores, 1 warning menor en `scripts/import-analyze.mjs` |
| Git | ✅ `main` limpio y sincronizado con `origin/main` (GitHub `coachjuanda/EstadisticasWD`) |
| Migraciones Supabase | ✅ 41 locales = 41 aplicadas en producción (sin desfase) |
| Dependencias | ⚠️ 6 vulnerabilidades (1 crítica en `next`, 3 altas, 2 moderadas) — todas con fix disponible |
| Seguridad BD (advisor Supabase) | ⚠️ 5 vistas `SECURITY DEFINER`, 13 funciones `SECURITY DEFINER` ejecutables por `anon`, protección de contraseñas filtradas desactivada |
| Tests automatizados | ❌ No existen |
| Deploy (Vercel) | ❔ No verificado: la conexión de Claude a Vercel necesita autorizar el equipo `coachjuandas-projects` |

**Conclusión:** la base es sólida y estable. Antes de agregar funcionalidades nuevas conviene una "fase 0" corta de mantenimiento: actualizar Next.js (vulnerabilidad crítica), cerrar los hallazgos de seguridad de Supabase y agregar una red mínima de tests.

## 2. Stack técnico

- **Framework:** Next.js 16.3.2 (App Router, Server Components, Server Actions). Ojo: es una versión con cambios grandes — el middleware ahora se llama `proxy.ts` (ver `AGENTS.md`).
- **UI:** React 19.2, Tailwind CSS 4, Recharts (gráficas).
- **Backend / BD / Auth:** Supabase (Postgres + RLS + Auth), proyecto `eutrcwxhbcygolgydkcz`. Clientes en `lib/supabase/` (`server`, `client`, `public`, `admin` = service role).
- **Reportes:** `@react-pdf/renderer` (PDF) y `exceljs` (Excel), en `lib/reports/` y `app/api/reports/`.
- **PWA:** instalable (`app/manifest.ts`, íconos en `public/`).
- **Hosting:** Vercel (deploy desde GitHub).
- Tamaño: ~16.000 líneas de TypeScript en `app/` y `lib/`, 26 commits.

## 3. Roles y módulos funcionales

Multi-rol desde sep 2026: una persona (`people`) puede tener varias `memberships` (rol + club); al entrar elige rol en `/select-role` y puede cambiar con el switcher del dashboard.

| Rol | Rutas | Qué hace |
|---|---|---|
| **Admin** | `/dashboard/admin/*` | Divisiones, ligas, torneos, equipos, nóminas (rosters), partidos (+ carga masiva), usuarios (+ carga masiva, reseteo de clave), plantilla de evaluación, evaluaciones, encuestas, asistencia a entrenamientos. Puede reabrir/corregir partidos finalizados. |
| **Coach** | `/dashboard/coach/*` | Partidos de sus equipos, evaluaciones técnicas + DOFA (incluye DOFA de portero), sesiones de entrenamiento y asistencia. |
| **Scorekeeper** | `/dashboard/scorekeeper/*` | Captura de estadísticas en vivo (`LiveMatchClient.tsx`), finalizar y reabrir su propio partido. |
| **Deportista** | `/dashboard/athlete/*` | Su perfil estadístico, sus partidos, evaluaciones y encuestas. |
| **Público (sin login)** | `/live/[matchId]` | Marcador y estadísticas en vivo; refresca cada 5 s por polling (`AutoRefresh.tsx`). |

Transversales: reportes de jugador / partido / equipo (pantalla + PDF + Excel), estadísticas de equipo con gráfica (`/dashboard/team-stats`), semáforo de vencimiento de evaluaciones, cambio de contraseña obligatorio en el primer login.

## 4. Arquitectura y seguridad

- **Autenticación:** login por cédula → `/api/login` resuelve el correo (sintético si no hay) con el cliente admin y abre sesión con Supabase Auth.
- **`proxy.ts`:** en cada request refresca la cookie de sesión y verifica `people.status = 'activo'`; si no, cierra la sesión. Bien resuelto.
- **Autorización:** por RLS en Postgres (funciones `current_user_role()`, `current_user_club_id()`, etc.) + chequeo de rol en los `layout.tsx` de cada sección.
- **Service role:** usado en 5 archivos de servidor (login, gestión de usuarios). Nunca expuesto al cliente. Correcto.
- **Auditoría:** `stat_audit_log` registra cambios en estadísticas de partido vía triggers.
- **Datos sensibles:** `.env.local`, `.admin_credentials_LOCAL.txt`, `Documentos WD/` y los scripts de importación con claves reales están en `.gitignore`. Correcto.

### Modelo de datos (34 tablas + 5 vistas)

- **Identidad:** `people`, `memberships`, `profiles`, `athlete_profiles`, `clubs`
- **Taxonomía deportiva:** `divisions`, `leagues`, `tournaments`, `tournament_divisions`, `tournament_stat_config`, `stat_definitions`
- **Equipos:** `teams`, `team_members`, `coach_teams`, `rosters`, `roster_players`
- **Partidos:** `matches`, `match_player_stats`, `match_team_stats`, `stat_audit_log`
- **Evaluaciones:** `evaluation_reports`, `evaluation_blocks`, `evaluation_items`, `evaluation_scores`, `evaluation_block_notes`, `evaluation_dofa`, `evaluation_goalie_dofa`
- **Encuestas:** `survey_templates`, `survey_questions`, `survey_responses`, `survey_answers`
- **Entrenamientos:** `training_sessions`, `training_session_divisions`, `training_session_coaches`, `training_attendance`
- **Vistas públicas:** `public_match_summary`, `public_match_player_stats`, `public_tournament_stat_config`, `coach_names`, `active_coach_options`

Hay restos de la migración a multi-rol (p. ej. `profiles` convive con `people`/`memberships`): candidato a limpieza.

## 5. Hallazgos y riesgos (priorizados)

### 🔴 Alta prioridad
1. **Vulnerabilidad crítica en `next` 16.3.2.** Actualizar a 16.4.6 (y `eslint-config-next` a la par). También `exceljs` → arrastra `uuid` vulnerable; `sharp`, `brace-expansion`, `source-map-js` se resuelven con `npm audit fix`.
2. **13 funciones `SECURITY DEFINER` ejecutables por `anon`** vía `/rest/v1/rpc/...` (p. ej. `set_active_membership`, `current_user_role`, funciones de trigger). Hay que revocar `EXECUTE` a `anon` (y a `authenticated` en las de trigger, que nunca deben llamarse directo). [Guía](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)
3. **5 vistas `SECURITY DEFINER`.** Son intencionales (vista pública en vivo sin login), pero hay que confirmar que solo exponen columnas no sensibles; las de nombres de coach (`coach_names`, `active_coach_options`) no deberían ser legibles por `anon`. [Guía](https://supabase.com/docs/guides/database/database-linter?lint=0010_security_definer_view)

### 🟡 Media prioridad
4. **Sin tests.** Cualquier cambio en la captura en vivo, las agregaciones de estadísticas o RLS se valida solo a mano. Recomendado: tests unitarios para `lib/` (agrupaciones, `dueStatus`, cálculos de reportes) y algún test de RLS.
5. **Límite de 1000 filas de PostgREST.** Con meses de partidos acumulados, consultas que traen todas las filas de `match_player_stats` (reportes, `loadTeamStats.ts`) pueden quedar truncadas silenciosamente. Revisar y mover agregaciones a SQL/RPC o paginar.
6. **Protección de contraseñas filtradas desactivada** en Supabase Auth (un clic en el dashboard). [Guía](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)
7. **`set_updated_at` sin `search_path` fijo** (warning menor del advisor).

### 🟢 Baja prioridad / deuda técnica
8. `README.md` sigue siendo el de plantilla de create-next-app.
9. Archivos grandes candidatos a dividir: `admin/users/actions.ts` (557 líneas), `LiveMatchClient.tsx` (506), `admin/matches/page.tsx` (424).
10. La vista pública usa polling cada 5 s; si crece el tráfico, Supabase Realtime sería más eficiente.
11. Tabla `profiles` heredada junto a `people`/`memberships`.
12. Archivos sueltos en la raíz (`.pptx`, `Brief_Tecnico...md`, `Imagenes/`) — se podrían mover a `docs/`.

## 6. Plan sugerido para esta actualización

**Fase 0 — Mantenimiento (1–2 sesiones)**
- Actualizar dependencias (`next` 16.4.6, supabase-js, react 19.3, tailwind) y correr `npm audit fix`; verificar build + prueba manual de captura en vivo.
- Migración `20261114000042_security_hardening.sql`: revocar `EXECUTE` a `anon`, fijar `search_path`, revisar vistas.
- Activar protección de contraseñas filtradas.
- README real del proyecto.

**Fase 1 — Red de seguridad**
- Vitest + tests para `lib/matches/*`, `lib/evaluations/dueStatus.ts`, `lib/reports/*`.
- Auditar consultas afectadas por el límite de 1000 filas.

**Fase 2 — Nuevas funcionalidades**
- Lo que el club haya identificado en estos meses de uso (recoger feedback de admin, coaches y scorekeepers antes de priorizar).
