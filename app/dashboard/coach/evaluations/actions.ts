'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/activeMembership';
import { parseEvaluationForm } from '@/lib/evaluations/parseEvaluationForm';

const BASE_PATH = '/dashboard/coach/evaluations';

async function requireCoach() {
  const supabase = await createClient();
  const membership = await requireRole(supabase, 'coach');

  return { supabase, coachId: membership.personId };
}

export async function createEvaluation(formData: FormData) {
  const { supabase, coachId } = await requireCoach();

  const athlete_id = formData.get('athlete_id') as string;
  const division_id = formData.get('division_id') as string;
  const new_report_id = formData.get('new_report_id') as string;

  if (!athlete_id || !division_id) {
    redirect(`${BASE_PATH}?error=${encodeURIComponent('Falta el deportista o la división.')}`);
  }
  if (!new_report_id) {
    redirect(`${BASE_PATH}?error=${encodeURIComponent('Falta el identificador de la evaluación. Abre el formulario de nuevo.')}`);
  }

  const { data: report, error: reportError } = await supabase
    .from('evaluation_reports')
    .insert({ id: new_report_id, athlete_id, coach_id: coachId, division_id })
    .select('id')
    .single();

  // 23505 = llave primaria repetida: este mismo formulario ya se guardó (doble
  // clic, o volver atrás y guardar otra vez). No se crea otro reporte; se
  // muestra el que ya existe con un aviso.
  if (reportError?.code === '23505') {
    redirect(`/dashboard/evaluations/${new_report_id}?ya_guardada=1`);
  }
  if (reportError) {
    redirect(`${BASE_PATH}?error=${encodeURIComponent(reportError.message)}`);
  }

  const { scores, blockNotes, dofa, goalieDofa } = parseEvaluationForm(formData.entries());

  const { error: scoresError } = await supabase
    .from('evaluation_scores')
    .insert(scores.map((s) => ({ report_id: report.id, item_id: s.item_id, score: s.score })));
  if (scoresError) {
    redirect(`${BASE_PATH}?error=${encodeURIComponent(scoresError.message)}`);
  }

  const { error: notesError } = await supabase
    .from('evaluation_block_notes')
    .insert(blockNotes.map((b) => ({ report_id: report.id, block_id: b.block_id, notes: b.notes })));
  if (notesError) {
    redirect(`${BASE_PATH}?error=${encodeURIComponent(notesError.message)}`);
  }

  if (dofa.length > 0) {
    const { error: dofaError } = await supabase
      .from('evaluation_dofa')
      .insert(dofa.map((d) => ({ report_id: report.id, quadrant: d.quadrant, subarea: d.subarea, notes: d.notes })));
    if (dofaError) {
      redirect(`${BASE_PATH}?error=${encodeURIComponent(dofaError.message)}`);
    }
  }

  if (goalieDofa.length > 0) {
    const { error: goalieDofaError } = await supabase
      .from('evaluation_goalie_dofa')
      .insert(goalieDofa.map((d) => ({ report_id: report.id, item: d.item, notes: d.notes })));
    if (goalieDofaError) {
      redirect(`${BASE_PATH}?error=${encodeURIComponent(goalieDofaError.message)}`);
    }
  }

  revalidatePath(BASE_PATH);
  redirect(`/dashboard/evaluations/${report.id}`);
}

export async function updateEvaluation(formData: FormData) {
  const { supabase } = await requireCoach();

  const report_id = formData.get('report_id') as string;
  if (!report_id) {
    redirect(`${BASE_PATH}?error=${encodeURIComponent('Falta el reporte.')}`);
  }

  const { scores, blockNotes, dofa, goalieDofa } = parseEvaluationForm(formData.entries());

  await supabase.from('evaluation_scores').delete().eq('report_id', report_id);
  const { error: scoresError } = await supabase
    .from('evaluation_scores')
    .insert(scores.map((s) => ({ report_id, item_id: s.item_id, score: s.score })));
  if (scoresError) {
    redirect(`${BASE_PATH}?error=${encodeURIComponent(scoresError.message)}`);
  }

  await supabase.from('evaluation_block_notes').delete().eq('report_id', report_id);
  const { error: notesError } = await supabase
    .from('evaluation_block_notes')
    .insert(blockNotes.map((b) => ({ report_id, block_id: b.block_id, notes: b.notes })));
  if (notesError) {
    redirect(`${BASE_PATH}?error=${encodeURIComponent(notesError.message)}`);
  }

  await supabase.from('evaluation_dofa').delete().eq('report_id', report_id);
  if (dofa.length > 0) {
    const { error: dofaError } = await supabase
      .from('evaluation_dofa')
      .insert(dofa.map((d) => ({ report_id, quadrant: d.quadrant, subarea: d.subarea, notes: d.notes })));
    if (dofaError) {
      redirect(`${BASE_PATH}?error=${encodeURIComponent(dofaError.message)}`);
    }
  }

  await supabase.from('evaluation_goalie_dofa').delete().eq('report_id', report_id);
  if (goalieDofa.length > 0) {
    const { error: goalieDofaError } = await supabase
      .from('evaluation_goalie_dofa')
      .insert(goalieDofa.map((d) => ({ report_id, item: d.item, notes: d.notes })));
    if (goalieDofaError) {
      redirect(`${BASE_PATH}?error=${encodeURIComponent(goalieDofaError.message)}`);
    }
  }

  revalidatePath(BASE_PATH);
  redirect(`/dashboard/evaluations/${report_id}`);
}
