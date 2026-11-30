/** JSON shapes returned by the backend API — used by the admin and public apps */
import type {
  ATTENDANCE_STATUSES, EMPLOYMENT_TYPES, EXAM_TYPES, GENDERS, LEAVE_STATUSES, ROLES, STAFF_STATUSES, STAFF_TYPES,
  STUDENT_STATUSES,
} from './constants';

export interface Asset {
  url: string;
  publicId: string;
  resourceType?: string;
  originalName?: string;
  bytes?: number;
}

export type Role = (typeof ROLES)[number];
export type Gender = (typeof GENDERS)[number];
export type StudentStatus = (typeof STUDENT_STATUSES)[number];
export type StaffType = (typeof STAFF_TYPES)[number];
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type StaffStatus = (typeof STAFF_STATUSES)[number];
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];
export type ExamType = (typeof EXAM_TYPES)[number];
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export interface List<T> {
  items: T[];
  total: number;
  page?: number;
  limit?: number;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  departmentId: string | null;
  department: string | null;
  staffId: string | null;
}

export interface UserRow extends SessionUser {
  active: boolean;
  createdAt: string;
}

/* ---------------- website ---------------- */

export interface Settings {
  campusName: string;
  campusNameEn: string;
  tagline: string;
  affiliation: string;
  established: string;
  address: string;
  addressEn: string;
  phone: string;
  altPhone: string;
  email: string;
  poBox: string;
  panNo: string;
  facebook: string;
  youtube: string;
  instagram: string;
  linkedin: string;
  mapEmbed: string;
  youtubeEmbed: string;
  logo: Asset | null;
  chiefName: string;
  chiefTitle: string;
  chiefPhoto: Asset | null;
  chiefMessage: string;
  introduction: string;
  vision: string;
  mission: string;
  stats: { label: string; value: string }[];
  quickLinks: { label: string; url: string }[];
  admissionOpen: boolean;
  admissionTitle: string;
  admissionText: string;
  admissionSteps: { title: string; text: string }[];
  reasons: { icon: string; title: string; text: string }[];
  testimonials: { name: string; role: string; quote: string; photo: Asset | null }[];
}

export interface Notice {
  id: string; slug: string; title: string; body: string; category: string;
  publishedAt: string; pinned: boolean; published: boolean;
  cover: Asset | null; attachments: Asset[] | null;
}

export interface Program {
  id: string; slug: string; title: string; code: string; level: string; faculty: string;
  departmentId: string | null; duration: string; seats: string; fee: string; eligibility: string;
  summary: string; description: string; cover: Asset | null; order: number; published: boolean;
  system: 'semester' | 'annual'; totalTerms: number;
}

export interface Department {
  id: string; slug: string; title: string; kind: 'academic' | 'administrative'; head: string;
  description: string; order: number; published: boolean;
}

export interface Post {
  id: string; slug: string; title: string; type: 'news' | 'event'; summary: string; body: string;
  eventDate: string | null; venue: string; publishedAt: string; cover: Asset | null; published: boolean;
}

export interface Slide {
  id: string; title: string; caption: string; linkUrl: string; linkLabel: string;
  image: Asset | null; order: number; published: boolean;
}

export interface GalleryItem { id: string; title: string; album: string; image: Asset | null; order: number }
export interface Download { id: string; title: string; category: string; file: Asset | null; order: number }
export interface Popup {
  id: string; title: string; image: Asset | null; linkUrl: string; buttonLabel: string;
  startsAt: string | null; endsAt: string | null;
}

export interface Message {
  id: string; name: string; email: string; phone: string; subject: string; body: string;
  read: boolean; createdAt: string;
}

/** Public projection of a staff member (the website Faculty page) */
export interface StaffPublic {
  id: string; slug: string; name: string; post: string; department: string | null;
  qualification: string; email: string; phone: string; photo: Asset | null;
}

/* ---------------- EMIS ---------------- */

export interface Ref { id: string; title: string }

export interface AcademicYear {
  id: string; name: string; startDate: string | null; endDate: string | null; isCurrent: boolean;
}

export interface Subject {
  id: string; code: string; title: string; programId: string; program?: Ref;
  term: number; creditHours: number;
  theoryFull: number; theoryPass: number; practicalFull: number; practicalPass: number;
  order: number;
}

export interface Student {
  id: string;
  studentId: string;
  name: string;
  nameNp: string;
  gender: Gender;
  dateOfBirth: string | null;
  dobBs: string;
  ethnicity: string;
  caste: string;
  religion: string;
  motherTongue: string;
  nationality: string;
  citizenshipNo: string;
  disability: boolean;
  disabilityType: string;
  province: string;
  district: string;
  municipality: string;
  ward: string;
  tole: string;
  tempAddress: string;
  phone: string;
  email: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  guardianOccupation: string;
  programId: string | null;
  program?: Ref | null;
  departmentId: string | null;
  department?: Ref | null;
  term: number;
  batch: string;
  rollNo: string;
  section: string;
  shift: string;
  tuRegNo: string;
  symbolNo: string;
  admissionDate: string | null;
  status: StudentStatus;
  scholarship: string;
  scholarshipName: string;
  prevSchool: string;
  prevBoard: string;
  prevGrade: string;
  prevPassedYear: string;
  photo: Asset | null;
  remarks: string;
  createdAt?: string;
}

export interface StaffMember {
  id: string;
  slug: string;
  staffCode: string;
  name: string;
  nameNp: string;
  post: string;
  departmentId: string | null;
  department?: Ref | null;
  type: StaffType;
  employment: EmploymentType;
  status: StaffStatus;
  gender: Gender;
  dateOfBirth: string | null;
  ethnicity: string;
  disability: boolean;
  qualification: string;
  qualificationLevel: string;
  specialization: string;
  joinDate: string | null;
  leftDate: string | null;
  citizenshipNo: string;
  panNo: string;
  address: string;
  email: string;
  phone: string;
  photo: Asset | null;
  order: number;
  published: boolean;
}

export interface TeachingAssignment {
  id: string; staffId: string; subjectId: string; section: string;
  staff?: { id: string; name: string }; subject?: Subject & { program?: Ref };
}

export interface RosterRow {
  studentId: string; name: string; rollNo: string; code: string; status: AttendanceStatus | null; remarks: string;
}

export interface StaffAttendanceRow {
  staffId: string; name: string; post: string; status: AttendanceStatus | null;
  checkIn: string; checkOut: string; remarks: string;
}

export interface Exam {
  id: string; title: string; type: ExamType; programId: string; program?: Ref;
  term: number; academicYearId: string | null; academicYear?: { id: string; name: string } | null;
  startDate: string | null; resultPublished: boolean; remarks: string;
  _count?: { marks: number };
}

export interface MarkRow {
  studentId: string; name: string; rollNo: string; code: string;
  theory: number | null; practical: number | null; absent: boolean;
}

export interface SubjectResult {
  subjectId: string; code: string; title: string;
  theoryFull: number; practicalFull: number;
  theory: number | null; practical: number | null; absent: boolean;
  total: number; full: number; passed: boolean; entered: boolean;
  grade: string; gradePoint: number;
}

export interface StudentResult {
  studentId: string; code: string; name: string; rollNo: string; symbolNo: string;
  subjects: SubjectResult[];
  total: number; full: number; percent: number; passed: boolean; division: string; rank: number | null;
  gpa: number; grade: string;
}

export interface ExamResults {
  exam: Exam;
  scale: { key: string; name: string };
  subjects: Subject[];
  results: StudentResult[];
  summary: { appeared: number; passed: number; failed: number; passRate: number };
}

/** A report is always a titled table so the admin can render and export any of them the same way */
export interface ReportTable {
  title: string;
  columns: string[];
  rows: (string | number)[][];
  note?: string;
}

/* ---------------- fee desk ---------------- */

export interface FeeHead { id: string; title: string; amount: number; departmentId: string | null; level: string; order: number }

export interface ReceiptLine { label: string; amount: number }

export interface FeeReceipt {
  id: string; billNo: string; date: string; studentId: string | null; studentName: string; studentCode: string;
  program: string; departmentName: string; departmentId: string | null; heading: string; lines: ReceiptLine[];
  subTotal: number; scholarship: number; previousBalance: number; rebate: number; total: number;
  paid: number; advance: number; amountInWords: string; paymentMethod: string; bank: string;
  depositedBy: string; remarks: string; receivedBy: string; voided: boolean; voidReason: string;
  createdAt: string;
}

/** What a class is billed each semester/year — applied to students as FeeCharge rows */
export interface FeeStructure {
  id: string; title: string; programId: string; program?: Ref; term: number; batch: string;
  lines: ReceiptLine[]; total: number; dueDate: string | null;
  _count?: { charges: number };
}

export interface FeeCharge {
  id: string; studentId: string; structureId: string | null; title: string; term: number;
  amount: number; dueDate: string | null; remarks: string; createdBy: string; createdAt: string;
}

/** Charged − credited (paid + scholarship + rebate on unvoided receipts); negative = advance */
export interface FeeBalance { charged: number; credited: number; balance: number }

export interface DueRow extends FeeBalance {
  studentId: string; code: string; name: string; program: string; term: number; section: string;
  rollNo: string; phone: string; guardianPhone: string;
}

/* ---------------- documents, leave, messaging ---------------- */

export interface StudentDocument {
  id: string; studentId: string; title: string; category: string; file: Asset; uploadedBy: string; createdAt: string;
}

export interface LeaveType { id: string; name: string; daysPerYear: number; paid: boolean; order: number }

export interface LeaveRequest {
  id: string; staffId: string; staff?: { id: string; name: string; post: string };
  leaveTypeId: string; leaveType?: LeaveType;
  fromDate: string; toDate: string; days: number; halfDay: boolean; reason: string; status: LeaveStatus;
  appliedBy: string; reviewedBy: string; reviewedAt: string | null; reviewNote: string; createdAt: string;
}

export interface LeaveBalance { leaveTypeId: string; name: string; allowed: number; used: number; pending: number; left: number | null }

export interface Broadcast {
  id: string; channel: 'sms' | 'email'; audience: string; subject: string; body: string;
  recipients: number; sent: number; failed: number; errors: string[]; sentBy: string; createdAt: string;
}

/* ---------------- dashboards (one per role, see backend/src/lib/dashboard) ---------------- */

export type DashTone = 'ok' | 'warn' | 'bad' | 'info';

export interface DashCard { label: string; value: string; sub?: string; href?: string; tone?: DashTone }

/** "Needs attention" item — the link goes to the page where it gets fixed */
export interface DashAlert { label: string; href: string; level: DashTone }

export interface DashChart {
  title: string;
  kind: 'columns' | 'bars';
  unit?: 'rs' | '%';
  points: { label: string; value: number }[];
  href?: string;
}

export interface DashRow {
  title: string;
  meta?: string;
  value?: string;
  tone?: DashTone;
  href?: string;
  action?: { label: string; href: string };
}

export interface DashList { title: string; href?: string; empty: string; rows: DashRow[] }

export interface Dashboard {
  role: Role;
  year: string | null;
  cards: DashCard[];
  charts: DashChart[];
  alerts: DashAlert[];
  lists: DashList[];
  actions: { label: string; href: string; primary?: boolean; external?: boolean }[];
}
