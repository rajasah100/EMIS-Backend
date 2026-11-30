import {
  EMPLOYMENT_TYPES, EXAM_TYPES, GENDERS, NOTICE_CATEGORIES, PAYMENT_METHODS, ROLES,
  STAFF_STATUSES, STAFF_TYPES, STUDENT_STATUSES,
} from '@/shared/constants';
import type { Spec } from './fields';

/* ---------------- website ---------------- */

export const noticeSpec: Spec = {
  title: 'required', body: 'string', category: NOTICE_CATEGORIES, publishedAt: 'date',
  pinned: 'bool', published: 'bool', cover: 'json', attachments: 'json',
};

export const departmentSpec: Spec = {
  title: 'required', kind: ['academic', 'administrative'], head: 'string', description: 'string',
  order: 'int', published: 'bool',
};

export const programSpec: Spec = {
  title: 'required', code: 'string', level: 'string', faculty: 'string', departmentId: 'ref',
  system: ['semester', 'annual'], totalTerms: 'int', duration: 'string', seats: 'string', fee: 'string',
  eligibility: 'string', summary: 'string', description: 'string', cover: 'json', order: 'int', published: 'bool',
};

export const slideSpec: Spec = {
  title: 'string', caption: 'string', linkUrl: 'string', linkLabel: 'string', image: 'json',
  order: 'int', published: 'bool',
};

export const postSpec: Spec = {
  title: 'required', type: ['news', 'event'], summary: 'string', body: 'string', eventDate: 'date',
  venue: 'string', publishedAt: 'date', cover: 'json', published: 'bool',
};

export const gallerySpec: Spec = {
  title: 'string', album: 'string', image: 'json', order: 'int', published: 'bool',
};

export const downloadSpec: Spec = {
  title: 'required', category: 'string', file: 'json', order: 'int', published: 'bool',
};

export const popupSpec: Spec = {
  title: 'string', image: 'json', linkUrl: 'string', buttonLabel: 'string', startsAt: 'date',
  endsAt: 'date', published: 'bool',
};

export const settingSpec: Spec = {
  campusName: 'string', campusNameEn: 'string', tagline: 'string', affiliation: 'string',
  established: 'string', address: 'string', addressEn: 'string', phone: 'string', altPhone: 'string',
  email: 'string', poBox: 'string', panNo: 'string', facebook: 'string', youtube: 'string',
  instagram: 'string', linkedin: 'string', mapEmbed: 'string', youtubeEmbed: 'string', logo: 'json',
  chiefName: 'string', chiefTitle: 'string', chiefPhoto: 'json', chiefMessage: 'string',
  introduction: 'string', vision: 'string', mission: 'string', stats: 'json', quickLinks: 'json',
  admissionOpen: 'bool', admissionTitle: 'string', admissionText: 'string', admissionSteps: 'json',
  reasons: 'json', testimonials: 'json',
};

export const userSpec: Spec = {
  name: 'required', email: 'required', role: ROLES, departmentId: 'ref', staffId: 'ref', active: 'bool',
};

/* ---------------- EMIS ---------------- */

export const studentSpec: Spec = {
  studentId: 'required', name: 'required', nameNp: 'string', gender: GENDERS, dateOfBirth: 'date',
  dobBs: 'string', ethnicity: 'string', caste: 'string', religion: 'string', motherTongue: 'string',
  nationality: 'string', citizenshipNo: 'string', disability: 'bool', disabilityType: 'string',
  province: 'string', district: 'string', municipality: 'string', ward: 'string', tole: 'string',
  tempAddress: 'string', phone: 'string', email: 'string', fatherName: 'string', motherName: 'string',
  guardianName: 'string', guardianRelation: 'string', guardianPhone: 'string', guardianOccupation: 'string',
  programId: 'ref', departmentId: 'ref', term: 'int', batch: 'string', rollNo: 'string', section: 'string',
  shift: 'string', tuRegNo: 'string', symbolNo: 'string', admissionDate: 'date', status: STUDENT_STATUSES,
  scholarship: 'string', scholarshipName: 'string', prevSchool: 'string', prevBoard: 'string',
  prevGrade: 'string', prevPassedYear: 'string', photo: 'json', remarks: 'string',
};

/** Fields shown on the public Faculty page — the only ones an editor may change */
export const staffPublicSpec: Spec = {
  name: 'required', post: 'string', departmentId: 'ref', qualification: 'string', email: 'string',
  phone: 'string', photo: 'json', order: 'int', published: 'bool',
};

export const staffSpec: Spec = {
  ...staffPublicSpec,
  staffCode: 'string', nameNp: 'string', type: STAFF_TYPES, employment: EMPLOYMENT_TYPES,
  status: STAFF_STATUSES, gender: GENDERS, dateOfBirth: 'date', ethnicity: 'string', disability: 'bool',
  qualificationLevel: 'string', specialization: 'string', joinDate: 'date', leftDate: 'date',
  citizenshipNo: 'string', panNo: 'string', address: 'string',
};

export const academicYearSpec: Spec = {
  name: 'required', startDate: 'date', endDate: 'date', isCurrent: 'bool',
};

export const subjectSpec: Spec = {
  code: 'string', title: 'required', programId: 'required', term: 'int', creditHours: 'float',
  theoryFull: 'float', theoryPass: 'float', practicalFull: 'float', practicalPass: 'float', order: 'int',
};

export const examSpec: Spec = {
  title: 'required', type: EXAM_TYPES, programId: 'required', term: 'int', academicYearId: 'ref',
  startDate: 'date', resultPublished: 'bool', remarks: 'string',
};

export const leaveTypeSpec: Spec = {
  name: 'required', daysPerYear: 'int', paid: 'bool', order: 'int',
};

/* ---------------- fees ---------------- */

export const feeHeadSpec: Spec = {
  title: 'required', amount: 'float', departmentId: 'ref', level: 'string', order: 'int', published: 'bool',
};

export const paymentMethods = PAYMENT_METHODS;
