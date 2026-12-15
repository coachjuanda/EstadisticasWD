import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/activeMembership';
import { buildUsageRows, summarizeUsage, type UsageActivity, type UsageStatus } from '@/lib/reports/usage';

const BASE_PATH = '/dashboard/admin/usage';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  coach: 'Coach',
  scorekeeper: 'Scorekeeper',
  deportista: 'Deportista',
};

const ROLE_FILTERS = [undefined, 'coach', 'deportista', 'scorekeeper', 'admin'] as const;

const STATUS_INFO: Record<UsageStatus, { label: string; className: string }> = {
  activo: { label: 'Últimos 7 días', className: 'bg-green-50 text-green-700' },
  reciente: { label: 'Hace 8 a 30 días', className: 'bg-blue-50 text-blue-700' },
  inactivo: { label: 'Hace más de 30 días', className: 'bg-amber-50 text-amber-700' },
  nunca: { label: 'Nunca ha entrado', className: 'bg-neutral-100 text-neutral-500' },
};

const STATUS_FILTERS: UsageStatus[] = ['activo', 'reciente', 'inactivo', 'nunca'];

type MembershipRow = {
  role: string;
  people: { id: string; full_name: string; status: string; must_change_password: boolean } | null;
};

const DATE_FORMAT = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function relativeDays(iso: string, now: Date): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  return `hace ${days} días`;
}

function filterHref(role: string | undefined, estado: string | undefined) {
  const qs = new URLSearchParams();
  if (role) qs.set('role', role);
  if (estado) qs.set('estado', estado);
  const s = qs.toString();
  return s ? `${BASE_PATH}?${s}` : BASE_PATH;
}

export default async function UsagePage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; estado?: string }>;
}) {
  const { role: roleFilter, estado } = await searchParams;
  const supabase = await createClient();
  // El layout también lo exige, pero layout y página se resuelven en paralelo:
  // esta página lee con la service_role key, así que se valida aquí mismo.
  const membership = await requireRole(supabase, 'admin');

  // service_role: el último ingreso solo está en auth.users, y la actividad de
  // todos (encuestas, evaluaciones) no siempre es visible para el admin por RLS.
  const admin = createAdminClient();

  const [{ data: memberships }, authUsers, evaluations, trainings, surveys] = await Promise.all([
    admin
      .from('memberships')
      .select('role, people!memberships_person_id_fkey(id, full_name, status, must_change_password)')
      .eq('club_id', membership.clubId)
      .returns<MembershipRow[]>(),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from('evaluation_reports').select('coach_id, created_at'),
    admin.from('training_sessions').select('created_by, created_at').eq('club_id', membership.clubId),
    admin.from('survey_responses').select('user_id, submitted_at'),
  ]);

  const peopleById = new Map<string, { id: string; fullName: string; roles: string[]; mustChangePassword: boolean }>();
  for (const m of memberships ?? []) {
    if (!m.people || m.people.status !== 'activo') continue;
    const existing = peopleById.get(m.people.id);
    if (existing) existing.roles.push(m.role);
    else
      peopleById.set(m.people.id, {
        id: m.people.id,
        fullName: m.people.full_name,
        roles: [m.role],
        mustChangePassword: m.people.must_change_password,
      });
  }

  const lastSignIns = new Map<string, string | null>(
    (authUsers.data?.users ?? []).map((u) => [u.id, u.last_sign_in_at ?? null])
  );

  const activities: UsageActivity[] = [
    ...(evaluations.data ?? []).map((r) => ({ personId: r.coach_id, kind: 'evaluation' as const, at: r.created_at })),
    ...(trainings.data ?? []).map((r) => ({ personId: r.created_by, kind: 'training' as const, at: r.created_at })),
    ...(surveys.data ?? []).map((r) => ({ personId: r.user_id, kind: 'survey' as const, at: r.submitted_at })),
  ];

  // Las estadísticas de partido son miles de filas: se cuentan por persona
  // (solo quienes pueden anotar), sin traerlas.
  const staff = Array.from(peopleById.values()).filter((p) => p.roles.some((r) => r !== 'deportista'));
  const statCounts = await Promise.all(
    staff.map(async (p) => {
      const { count } = await admin
        .from('stat_audit_log')
        .select('id', { count: 'exact', head: true })
        .eq('changed_by', p.id);
      return [p.id, count ?? 0] as const;
    })
  );

  const now = new Date();
  const allRows = buildUsageRows({
    people: Array.from(peopleById.values()),
    lastSignIns,
    activities,
    statsByPerson: new Map(statCounts),
    now,
  });

  const roleRows = allRows.filter((r) => !roleFilter || r.roles.includes(roleFilter));
  const summary = summarizeUsage(roleRows);
  const rows = roleRows.filter((r) => !estado || r.status === estado);
  const loadError = authUsers.error || evaluations.error || trainings.error || surveys.error;

  const cards = [
    { label: 'Usuarios', value: summary.total, estado: undefined },
    { label: 'Activos (7 días)', value: summary.activo, estado: 'activo' },
    { label: 'Activos (30 días)', value: summary.ultimoMes, estado: undefined },
    { label: 'Nunca han entrado', value: summary.nunca, estado: 'nunca' },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-xl font-semibold text-neutral-900">Uso de la app</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Último ingreso de cada persona y lo que ha registrado. Solo personas activas.
      </p>

      {loadError && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          No se pudo cargar parte de la información. Intenta de nuevo.
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        {ROLE_FILTERS.map((r) => (
          <a
            key={r ?? 'todos'}
            href={filterHref(r, estado)}
            className={r === roleFilter ? 'font-semibold text-brand-blue' : 'text-neutral-500 hover:underline'}
          >
            {r ? ROLE_LABELS[r] : 'Todos'}
          </a>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-neutral-200 bg-white p-3">
            <p className="text-xs text-neutral-500">{c.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-900">{c.value}</p>
            {summary.total > 0 && c.label !== 'Usuarios' && (
              <p className="text-xs tabular-nums text-neutral-400">{Math.round((c.value / summary.total) * 100)}%</p>
            )}
          </div>
        ))}
      </div>
      {summary.sinCambiarClave > 0 && (
        <p className="mt-2 text-xs text-neutral-500">
          {summary.sinCambiarClave} persona{summary.sinCambiarClave === 1 ? '' : 's'} aún no ha
          {summary.sinCambiarClave === 1 ? '' : 'n'} cambiado su contraseña inicial.
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-neutral-500">Mostrar:</span>
        <a
          href={filterHref(roleFilter, undefined)}
          className={`rounded-full px-2.5 py-1 ${!estado ? 'bg-brand-blue text-white' : 'border border-neutral-300 text-neutral-600 hover:bg-neutral-100'}`}
        >
          Todos
        </a>
        {STATUS_FILTERS.map((s) => (
          <a
            key={s}
            href={filterHref(roleFilter, s)}
            className={`rounded-full px-2.5 py-1 ${estado === s ? 'bg-brand-blue text-white' : 'border border-neutral-300 text-neutral-600 hover:bg-neutral-100'}`}
          >
            {STATUS_INFO[s].label}
          </a>
        ))}
      </div>

      <div className="mt-3 overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-neutral-500">
              <th className="px-3 py-2 font-medium">Persona</th>
              <th className="px-3 py-2 font-medium">Última actividad</th>
              <th className="px-3 py-2 text-right font-medium">Evaluaciones</th>
              <th className="px-3 py-2 text-right font-medium">Entrenamientos</th>
              <th className="px-3 py-2 text-right font-medium">Encuestas</th>
              <th className="px-3 py-2 text-right font-medium">Estadísticas</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100 align-top">
                <td className="px-3 py-2">
                  <p className="font-medium text-neutral-900">{r.fullName}</p>
                  <p className="text-xs text-neutral-500">
                    {r.roles.map((role) => ROLE_LABELS[role] ?? role).join(' · ')}
                    {r.mustChangePassword && ' · sin cambiar contraseña'}
                  </p>
                </td>
                <td className="px-3 py-2">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${STATUS_INFO[r.status].className}`}>
                    {STATUS_INFO[r.status].label}
                  </span>
                  {r.lastActivityAt && (
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {DATE_FORMAT.format(new Date(r.lastActivityAt))} · {relativeDays(r.lastActivityAt, now)}
                    </p>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.evaluations || '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.trainings || '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.surveys || '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.stats || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-4 text-sm text-neutral-500">Nadie coincide con ese filtro.</p>}
      </div>

      <p className="mt-3 text-xs text-neutral-400">
        &quot;Última actividad&quot; es la fecha más reciente entre el último ingreso y lo último que la persona guardó.
        Entrenamientos cuenta las sesiones que registró; Estadísticas, los cambios que anotó en partidos en vivo.
        La app no guarda qué pantallas abre cada persona.
      </p>
    </div>
  );
}
