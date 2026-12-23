export type GradeStudent = { id: string; name?: string | null };
export type GradeAssignment = {
  id: string;
  competency: string;
  weight?: number;
  submissions: { studentId: string; score: number | null }[];
};
export type AssessmentGradebook = {
  programId: string;
  batchId: string;
  students: GradeStudent[];
  legacyStudentIds: string[];
  editableStudentIds?: string[];
  isReadOnly: boolean;
  competencies: any[];
  programCompetencies: any[];
  rubrikAssessments: any[];
  competencyScores: any[];
  externalScores: any[];
  assignments: GradeAssignment[];
  attendanceScores: Record<string, any>;
  phaseDates?: any;
};

export function uniqueGradeStudents(students: GradeStudent[]) {
  return [...new Map(students.filter(s => s?.id).map(s => [s.id, s])).values()];
}

// Preserve the gradebook's existing weighted assignment calculation and clamps.
// Null distinguishes an absent source from a recorded zero for new display rows.
export function assignmentGrade(studentId: string, competencyId: string, competencies: any[], assignments: GradeAssignment[], weightUpdates: Record<string, number> = {}): number | null {
  const compName = competencies.find(c => c.id === competencyId)?.name ?? competencyId;
  let total = 0;
  let found = false;
  const seen = new Set<string>();
  for (const assignment of assignments) {
    if (seen.has(assignment.id) || (assignment.competency !== competencyId && assignment.competency !== compName)) continue;
    seen.add(assignment.id);
    const submission = assignment.submissions.find(s => s.studentId === studentId);
    const score = submission?.score !== undefined && submission.score !== null ? Number(submission.score) : NaN;
    if (Number.isFinite(score)) {
      found = true;
      // Legacy calculation ignores zero contributions.
      if (score) total += Math.max(65, Math.min(95, score)) * (weightUpdates[assignment.id] ?? (assignment.weight || 0.1));
    }
  }
  return found ? Math.max(65, Math.min(95, total)) : null;
}

export async function loadAssessmentGradebook(baseUrl: string, batchId: string, programId: string, signal: AbortSignal, request: typeof fetch = fetch): Promise<AssessmentGradebook> {
  const response = await request(`${baseUrl}/classes/batches/${encodeURIComponent(batchId)}/recap-classes?view=program&programId=${encodeURIComponent(programId)}`, {
    headers: { Accept: 'application/json' }, credentials: 'include', signal,
  });
  if (!response.ok) throw new Error('Gagal memuat tabel penilaian.');
  const data = await response.json();
  if (data?.batchId !== batchId || data?.programId !== programId || !['students', 'legacyStudentIds', 'competencies', 'rubrikAssessments', 'programCompetencies', 'assignments', 'competencyScores', 'externalScores'].every(key => Array.isArray(data[key])) || !data.attendanceScores) {
    throw new Error('Data tabel penilaian tidak sesuai pilihan.');
  }
  return { ...data, students: uniqueGradeStudents(data.students) };
}

export const displayedGrade = (value: number) => !value || Number.isNaN(value) || value < 65 ? 65 : Math.min(100, value);

export function rubricGrade(studentId: string, rubric: any, rubrics: any[], externalScores: any[], competencyScores: any[], calculateCompetency: (studentId: string, competencyId: string) => number | null, legacy: boolean, seen = new Set<string>()): number | null {
  if (!rubric || seen.has(rubric.id)) return legacy ? 65 : null;
  const external = externalScores.find(s => s.studentId === studentId && s.rubrikAssessmentId === rubric.id);
  if (external?.score !== undefined && external.score !== null) return displayedGrade(parseFloat(external.score) || 65);
  const path = new Set(seen).add(rubric.id);
  let total = 0;
  let hasComponents = false;
  let hasData = false;
  for (const component of rubric.competencies || []) {
    hasComponents = true;
    const direct = competencyScores.find(s => s.studentId === studentId && s.competencyId === component.competencyId);
    const value = direct?.score ?? calculateCompetency(studentId, component.competencyId);
    if (value !== null && value !== undefined) hasData = true;
    total += (value ?? 65) * (parseFloat(component.weight) || 0);
  }
  for (const component of rubric.subAssessments || []) {
    hasComponents = true;
    const target = rubrics.find(r => r.id === component.assessmentId);
    if (target) {
      const value = rubricGrade(studentId, target, rubrics, externalScores, competencyScores, calculateCompetency, legacy, path);
      if (value !== null) hasData = true;
      total += (value ?? 65) * (parseFloat(component.weight) || 0);
    }
  }
  if (!hasComponents) return legacy ? 65 : null;
  if (!hasData && !legacy) return null;
  return displayedGrade(total);
}

export function canEditGrade(studentId: string, legacyStudentIds: string[] | undefined, readOnly: boolean) {
  return !readOnly && (legacyStudentIds === undefined || legacyStudentIds.includes(studentId));
}

export function filterGradeStudents<T extends { name?: string | null }>(students: T[], search: string, order: 'asc' | 'desc') {
  return students.filter(s => !search || s.name?.toLowerCase().includes(search.toLowerCase())).sort((a, b) => order === 'asc' ? (a.name || '').localeCompare(b.name || '') : (b.name || '').localeCompare(a.name || ''));
}

export function gradeStudentPage<T>(students: T[], page: number, size = 10) {
  return students.slice((page - 1) * size, page * size);
}

export function watchAssessmentGradebook(baseUrl: string, batchId: string, programId: string, onData: (data: AssessmentGradebook) => void, onError: () => void, request: typeof fetch = fetch) {
  const controller = new AbortController();
  let current = true;
  void loadAssessmentGradebook(baseUrl, batchId, programId, controller.signal, request)
    .then(data => { if (current) onData(data); })
    .catch(() => { if (current) onError(); });
  return () => { current = false; controller.abort(); };
}
