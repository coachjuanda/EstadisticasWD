import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { loadViewAsAthlete } from '@/lib/auth/viewAs';

export default async function ViewAsLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ athleteId: string }>;
}) {
  const { athleteId } = await params;
  const supabase = await createClient();
  const athlete = await loadViewAsAthlete(supabase, athleteId);
  if (!athlete) redirect('/dashboard/admin/users?role=deportista');

  return (
    <div className="-m-6 min-h-full bg-neutral-50">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
        <span>
          Estás viendo la app como <strong>{athlete.fullName}</strong> · solo lectura
        </span>
        <Link href="/dashboard/admin/users?role=deportista" className="font-semibold hover:underline">
          Salir
        </Link>
      </div>
      {children}
    </div>
  );
}
