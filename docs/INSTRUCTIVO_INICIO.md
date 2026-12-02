# Instructivo para iniciar una sesión de trabajo

Paso a paso para retomar el desarrollo de la app Hockey.One / Wild Dogs en este Mac.

## Datos de referencia

| Qué | Valor |
|---|---|
| Carpeta del proyecto | `/Users/juanda/Documents/Estadisticas Wild Dogs/hockeyone-app` |
| Repositorio | https://github.com/coachjuanda/EstadisticasWD (rama `main`) |
| Supabase (proyecto) | `eutrcwxhbcygolgydkcz` → https://supabase.com/dashboard/project/eutrcwxhbcygolgydkcz |
| Hosting | Vercel, equipo `coachjuandas-projects` |
| Servidor local | http://localhost:3000 |
| Node / npm instalados | Node 22.23, npm 10.9 |

> ⚠️ **No hay base de datos local:** el servidor de desarrollo se conecta a la **Supabase de producción** (claves en `.env.local`). Todo lo que crees o borres en local afecta los datos reales del club. Para pruebas, usa un partido/usuario de prueba y bórralo al terminar.

---

## Paso 1 — Abrir el proyecto en Claude

**Opción A: app de escritorio Claude (recomendada)**
1. Abre la app **Claude** → pestaña **Code**.
2. Nueva sesión → elige la carpeta `Documents/Estadisticas Wild Dogs/hockeyone-app`.
3. Claude lee automáticamente `CLAUDE.md` / `AGENTS.md` (reglas del proyecto) y su memoria del proyecto.

**Opción B: terminal**
```bash
cd "/Users/juanda/Documents/Estadisticas Wild Dogs/hockeyone-app"
```
```bash
claude
```

## Paso 2 — Traer los últimos cambios

```bash
git checkout main
```
```bash
git pull
```
```bash
git status
```
Debe decir `working tree clean`. Si hay cambios sin guardar de otra sesión, decide si se commitean o se descartan antes de seguir.

## Paso 3 — Verificar variables de entorno

El archivo `.env.local` (no está en git) debe tener estas tres variables:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```
Si falta o se perdió: Supabase dashboard → *Project Settings → API* (o en Vercel → *Settings → Environment Variables*). **Nunca** lo subas a git ni lo pegues en chats públicos.

## Paso 4 — Instalar dependencias

Solo hace falta la primera vez o cuando cambie `package.json`:
```bash
npm install
```

## Paso 5 — Levantar el servidor

**Desde Claude (app de escritorio):** pídele *"levanta el servidor"*. Usa `.claude/launch.json` (config `hockeyone-dev`) y abre la app en el panel de navegador integrado.

**Desde la terminal:**
```bash
npm run dev
```
Abre http://localhost:3000 → `/login`. Para detenerlo: `Ctrl + C`.

Para probar en iPad/celular en la misma red Wi-Fi: usa la IP del Mac (la muestra `npm run dev` como *Network*), p. ej. `http://192.168.x.x:3000`.

## Paso 6 — Comprobar que todo está sano (antes de subir cambios)

```bash
npm test
```
```bash
npx tsc --noEmit
```
```bash
npm run lint
```
```bash
npm run build
```
Los cuatro deben pasar sin errores. `npm test` corre las pruebas automáticas (Vitest) en menos de un segundo; mientras programas, `npm run test:watch` las vuelve a correr cada vez que guardas un archivo. El build es importante: Vercel falla si falla aquí (ya pasó con `/cambiar-clave`).

## Paso 7 — Flujo de trabajo con Claude

1. Describe el cambio en lenguaje natural (qué rol, qué pantalla, qué debe pasar).
2. Para cambios grandes pide primero un plan (*"planifica antes de tocar código"*).
3. Claude edita, verifica con el servidor local y te muestra el resultado.
4. **Cambios de base de datos:** siempre como archivo nuevo en `supabase/migrations/` con el siguiente número (el último es `20260905000041`). Revísalo antes de aplicarlo a producción.
5. Pide el commit cuando estés conforme (*"haz commit"*). Mensajes en español, como los anteriores.

## Paso 8 — Publicar (deploy)

```bash
git push
```
Vercel despliega automáticamente `main` a producción. Revisa el estado en el dashboard de Vercel. Si quieres que Claude lo revise, autoriza su acceso al equipo `coachjuandas-projects` cuando te lo pida.

Si hay una migración nueva, aplícala a Supabase **antes** del push (si el código nuevo depende de ella):
```bash
supabase db push
```

---

## Reglas importantes

- **Datos personales reales** (cédulas, fechas de nacimiento de menores) y scripts con contraseñas → solo locales, siempre en `.gitignore` (`Documentos WD/`, `scripts/import-*.mjs`, `.admin_credentials_LOCAL.txt`).
- **Next.js 16** tiene cambios respecto a versiones anteriores (p. ej. el middleware es `proxy.ts`). Claude debe consultar `node_modules/next/dist/docs/` antes de usar APIs nuevas.
- Crear el primer admin en un proyecto nuevo: `node scripts/bootstrap-admin.mjs`.

## Problemas comunes

| Síntoma | Solución |
|---|---|
| `Port 3000 is in use` | Ya hay un servidor corriendo; ciérralo o usa el que está abierto. |
| Login redirige siempre a `/login` | Revisa `.env.local` y que la persona esté `activo` en `people`. |
| "Tu cuenta está inactiva" | El admin la marcó inactiva; reactivar en *Admin → Usuarios*. |
| Build falla en Vercel pero no en local | Corre `npm run build` local; revisa variables de entorno en Vercel. |
| Error de módulo tras `git pull` | `npm install` (cambió `package.json`). |
