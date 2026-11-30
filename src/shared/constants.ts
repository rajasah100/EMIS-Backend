/** Option lists shared by the API (validation) and the admin forms (selects).
 *  The categories follow the UGC Nepal / MoEST EMIS reporting formats. */

export const GENDERS = ['male', 'female', 'other'] as const;

/** EMIS caste/ethnicity groups */
export const ETHNICITIES = [
  'Dalit', 'Janajati', 'Madhesi', 'Muslim', 'Brahmin/Chhetri', 'Tharu', 'Other',
] as const;

export const PROVINCES = [
  'Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim',
] as const;

export const STUDENT_STATUSES = ['active', 'graduated', 'dropout', 'transferred', 'suspended'] as const;

export const SCHOLARSHIP_TYPES = ['none', 'full', 'partial', 'merit', 'needs_based', 'dalit', 'disabled', 'other'] as const;

export const STAFF_TYPES = ['teaching', 'non_teaching'] as const;

export const EMPLOYMENT_TYPES = ['permanent', 'temporary', 'contract', 'part_time', 'visiting'] as const;

export const STAFF_STATUSES = ['active', 'on_leave', 'left', 'retired'] as const;

export const QUALIFICATION_LEVELS = ['Below SLC', 'SLC/SEE', '+2', 'Bachelor', 'Master', 'MPhil', 'PhD'] as const;

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'leave'] as const;

export const EXAM_TYPES = ['internal', 'terminal', 'pre_board', 'final', 'board'] as const;

export const PROGRAM_LEVELS = ['+2', 'Bachelor', 'Master'] as const;

export const NOTICE_CATEGORIES = ['General', 'Admission', 'Examination', 'Result', 'Scholarship', 'Career'] as const;

export const PAYMENT_METHODS = ['Cash', 'Bank Deposit', 'Cheque', 'Online'] as const;

export const ROLES = ['admin', 'editor', 'emis', 'department', 'teacher'] as const;

export const ROLE_LABELS: Record<(typeof ROLES)[number], string> = {
  admin: 'admin — everything',
  editor: 'editor — website content',
  emis: 'emis — EMIS officer (all records)',
  department: 'department — fee desk and EMIS for one department',
  teacher: 'teacher — attendance and marks for assigned subjects',
};

/** Human label for a snake_case enum value */
export const label = (v: string | null | undefined): string => (v
  ? v.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  : '—');

/** TU-style division from a percentage (only meaningful once every subject is passed) */
export function division(percent: number): string {
  if (percent >= 80) return 'Distinction';
  if (percent >= 60) return 'First';
  if (percent >= 45) return 'Second';
  return 'Third';
}

/* ---------------- letter grades ---------------- */

type GradeBand = { min: number; grade: string; point: number };

/**
 * Grading scales, highest band first. A subject that is not passed always gets `fail`, whatever its percentage.
 *  neb → NEB +2 grading (2078 onwards)
 *  tu  → TU semester grading; a subject passed below 50% gets C
 * Edit the bands here if the university changes them.
 */
export const GRADE_SCALES: Record<'neb' | 'tu', { name: string; bands: GradeBand[]; fail: GradeBand }> = {
  neb: {
    name: 'NEB grading (+2)',
    bands: [
      { min: 90, grade: 'A+', point: 4.0 }, { min: 80, grade: 'A', point: 3.6 },
      { min: 70, grade: 'B+', point: 3.2 }, { min: 60, grade: 'B', point: 2.8 },
      { min: 50, grade: 'C+', point: 2.4 }, { min: 40, grade: 'C', point: 2.0 },
      { min: 35, grade: 'D', point: 1.6 }, { min: 0, grade: 'D', point: 1.6 },
    ],
    fail: { min: 0, grade: 'NG', point: 0 },
  },
  tu: {
    name: 'TU semester grading',
    bands: [
      { min: 90, grade: 'A', point: 4.0 }, { min: 80, grade: 'A-', point: 3.7 },
      { min: 70, grade: 'B+', point: 3.3 }, { min: 60, grade: 'B', point: 3.0 },
      { min: 50, grade: 'B-', point: 2.7 }, { min: 0, grade: 'C', point: 2.0 },
    ],
    fail: { min: 0, grade: 'F', point: 0 },
  },
};

export type GradeScale = keyof typeof GRADE_SCALES;

/** +2 programs use the NEB scale, everything else the TU scale */
export const scaleFor = (programLevel: string | null | undefined): GradeScale => (programLevel === '+2' ? 'neb' : 'tu');

export function gradeFor(percent: number, passed: boolean, scale: GradeScale) {
  const s = GRADE_SCALES[scale];
  const band = passed ? s.bands.find((b) => percent >= b.min) ?? s.fail : s.fail;
  return { grade: band.grade, point: band.point };
}

/* ---------------- fees, leave, messaging ---------------- */

export const DOCUMENT_CATEGORIES = [
  'Citizenship', 'Birth certificate', 'SEE/SLC certificate', '+2 transcript', 'Character certificate',
  'Migration certificate', 'Bachelor transcript', 'Scholarship letter', 'Photo', 'Other',
] as const;

export const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;

export const MESSAGE_CHANNELS = ['sms', 'email'] as const;

/** Who a message goes to. Student audiences can be narrowed by program/semester/section. */
export const AUDIENCES = {
  students: 'Students',
  guardians: 'Guardians of students',
  dues: 'Students with fee due (guardian phone if no student phone)',
  absent: 'Students absent on a date (and their guardians)',
  staff: 'Teachers and staff',
  custom: 'Phone numbers / emails I type',
} as const;

export type Audience = keyof typeof AUDIENCES;

/** Placeholders the message text may use — filled in per recipient */
export const MESSAGE_PLACEHOLDERS = ['{name}', '{studentId}', '{due}', '{date}', '{campus}'] as const;
