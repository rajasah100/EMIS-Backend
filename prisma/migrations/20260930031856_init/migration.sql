    -- CreateEnum
    CREATE TYPE "Role" AS ENUM ('admin', 'editor', 'emis', 'department', 'teacher');

    -- CreateEnum
    CREATE TYPE "NoticeCategory" AS ENUM ('General', 'Admission', 'Examination', 'Result', 'Scholarship', 'Career');

    -- CreateEnum
    CREATE TYPE "DepartmentKind" AS ENUM ('academic', 'administrative');

    -- CreateEnum
    CREATE TYPE "TermSystem" AS ENUM ('semester', 'annual');

    -- CreateEnum
    CREATE TYPE "PostType" AS ENUM ('news', 'event');

    -- CreateEnum
    CREATE TYPE "Gender" AS ENUM ('male', 'female', 'other');

    -- CreateEnum
    CREATE TYPE "StudentStatus" AS ENUM ('active', 'graduated', 'dropout', 'transferred', 'suspended');

    -- CreateEnum
    CREATE TYPE "StaffType" AS ENUM ('teaching', 'non_teaching');

    -- CreateEnum
    CREATE TYPE "EmploymentType" AS ENUM ('permanent', 'temporary', 'contract', 'part_time', 'visiting');

    -- CreateEnum
    CREATE TYPE "StaffStatus" AS ENUM ('active', 'on_leave', 'left', 'retired');

    -- CreateEnum
    CREATE TYPE "AttendanceStatus" AS ENUM ('present', 'absent', 'late', 'leave');

    -- CreateEnum
    CREATE TYPE "ExamType" AS ENUM ('internal', 'terminal', 'pre_board', 'final', 'board');

    -- CreateTable
    CREATE TABLE "User" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "email" TEXT NOT NULL,
        "password" TEXT NOT NULL,
        "role" "Role" NOT NULL DEFAULT 'editor',
        "departmentId" TEXT,
        "staffId" TEXT,
        "active" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "User_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Setting" (
        "id" TEXT NOT NULL DEFAULT 'site',
        "campusName" TEXT NOT NULL DEFAULT 'Salhesh Campus Lahan',
        "campusNameEn" TEXT NOT NULL DEFAULT 'Salhesh Campus Lahan',
        "tagline" TEXT NOT NULL DEFAULT 'Empowering Futures with Quality Education',
        "affiliation" TEXT NOT NULL DEFAULT 'Affiliated to Tribhuvan University',
        "established" TEXT NOT NULL DEFAULT '',
        "address" TEXT NOT NULL DEFAULT 'Lahan Municipality-08, Lahan, Siraha',
        "addressEn" TEXT NOT NULL DEFAULT 'Lahan-08, Siraha, Nepal',
        "phone" TEXT NOT NULL DEFAULT '',
        "altPhone" TEXT NOT NULL DEFAULT '',
        "email" TEXT NOT NULL DEFAULT '',
        "poBox" TEXT NOT NULL DEFAULT '',
        "panNo" TEXT NOT NULL DEFAULT '',
        "facebook" TEXT NOT NULL DEFAULT '',
        "youtube" TEXT NOT NULL DEFAULT '',
        "instagram" TEXT NOT NULL DEFAULT '',
        "linkedin" TEXT NOT NULL DEFAULT '',
        "mapEmbed" TEXT NOT NULL DEFAULT '',
        "youtubeEmbed" TEXT NOT NULL DEFAULT '',
        "logo" JSONB,
        "chiefName" TEXT NOT NULL DEFAULT '',
        "chiefTitle" TEXT NOT NULL DEFAULT 'Campus Chief',
        "chiefPhoto" JSONB,
        "chiefMessage" TEXT NOT NULL DEFAULT '',
        "introduction" TEXT NOT NULL DEFAULT '',
        "vision" TEXT NOT NULL DEFAULT '',
        "mission" TEXT NOT NULL DEFAULT '',
        "stats" JSONB NOT NULL DEFAULT '[]',
        "quickLinks" JSONB NOT NULL DEFAULT '[]',
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Notice" (
        "id" TEXT NOT NULL,
        "slug" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "body" TEXT NOT NULL DEFAULT '',
        "category" "NoticeCategory" NOT NULL DEFAULT 'General',
        "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "pinned" BOOLEAN NOT NULL DEFAULT false,
        "published" BOOLEAN NOT NULL DEFAULT true,
        "cover" JSONB,
        "attachments" JSONB,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Notice_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Department" (
        "id" TEXT NOT NULL,
        "slug" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "kind" "DepartmentKind" NOT NULL DEFAULT 'academic',
        "head" TEXT NOT NULL DEFAULT '',
        "description" TEXT NOT NULL DEFAULT '',
        "order" INTEGER NOT NULL DEFAULT 0,
        "published" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Program" (
        "id" TEXT NOT NULL,
        "slug" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "code" TEXT NOT NULL DEFAULT '',
        "level" TEXT NOT NULL DEFAULT 'Bachelor',
        "faculty" TEXT NOT NULL DEFAULT '',
        "departmentId" TEXT,
        "system" "TermSystem" NOT NULL DEFAULT 'semester',
        "totalTerms" INTEGER NOT NULL DEFAULT 8,
        "duration" TEXT NOT NULL DEFAULT '',
        "seats" TEXT NOT NULL DEFAULT '',
        "fee" TEXT NOT NULL DEFAULT '',
        "eligibility" TEXT NOT NULL DEFAULT '',
        "summary" TEXT NOT NULL DEFAULT '',
        "description" TEXT NOT NULL DEFAULT '',
        "cover" JSONB,
        "order" INTEGER NOT NULL DEFAULT 0,
        "published" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Program_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Slide" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL DEFAULT '',
        "caption" TEXT NOT NULL DEFAULT '',
        "linkUrl" TEXT NOT NULL DEFAULT '',
        "linkLabel" TEXT NOT NULL DEFAULT '',
        "image" JSONB,
        "order" INTEGER NOT NULL DEFAULT 0,
        "published" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Slide_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Post" (
        "id" TEXT NOT NULL,
        "slug" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "type" "PostType" NOT NULL DEFAULT 'news',
        "summary" TEXT NOT NULL DEFAULT '',
        "body" TEXT NOT NULL DEFAULT '',
        "eventDate" TIMESTAMP(3),
        "venue" TEXT NOT NULL DEFAULT '',
        "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "cover" JSONB,
        "published" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Post_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "GalleryItem" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL DEFAULT '',
        "album" TEXT NOT NULL DEFAULT 'Campus',
        "image" JSONB,
        "order" INTEGER NOT NULL DEFAULT 0,
        "published" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "GalleryItem_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Download" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "category" TEXT NOT NULL DEFAULT 'Forms',
        "file" JSONB,
        "order" INTEGER NOT NULL DEFAULT 0,
        "published" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Download_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Popup" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL DEFAULT '',
        "image" JSONB,
        "linkUrl" TEXT NOT NULL DEFAULT '',
        "buttonLabel" TEXT NOT NULL DEFAULT '',
        "startsAt" TIMESTAMP(3),
        "endsAt" TIMESTAMP(3),
        "published" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Popup_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Message" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "email" TEXT NOT NULL DEFAULT '',
        "phone" TEXT NOT NULL DEFAULT '',
        "subject" TEXT NOT NULL DEFAULT '',
        "body" TEXT NOT NULL,
        "read" BOOLEAN NOT NULL DEFAULT false,
        "ip" TEXT NOT NULL DEFAULT '',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Counter" (
        "key" TEXT NOT NULL,
        "value" INTEGER NOT NULL DEFAULT 0,

        CONSTRAINT "Counter_pkey" PRIMARY KEY ("key")
    );

    -- CreateTable
    CREATE TABLE "AcademicYear" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "startDate" TIMESTAMP(3),
        "endDate" TIMESTAMP(3),
        "isCurrent" BOOLEAN NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "AcademicYear_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Subject" (
        "id" TEXT NOT NULL,
        "code" TEXT NOT NULL DEFAULT '',
        "title" TEXT NOT NULL,
        "programId" TEXT NOT NULL,
        "term" INTEGER NOT NULL DEFAULT 1,
        "creditHours" DOUBLE PRECISION NOT NULL DEFAULT 3,
        "theoryFull" DOUBLE PRECISION NOT NULL DEFAULT 100,
        "theoryPass" DOUBLE PRECISION NOT NULL DEFAULT 35,
        "practicalFull" DOUBLE PRECISION NOT NULL DEFAULT 0,
        "practicalPass" DOUBLE PRECISION NOT NULL DEFAULT 0,
        "order" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Subject_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "TeachingAssignment" (
        "id" TEXT NOT NULL,
        "staffId" TEXT NOT NULL,
        "subjectId" TEXT NOT NULL,
        "section" TEXT NOT NULL DEFAULT '',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "TeachingAssignment_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Student" (
        "id" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "nameNp" TEXT NOT NULL DEFAULT '',
        "gender" "Gender" NOT NULL DEFAULT 'male',
        "dateOfBirth" TIMESTAMP(3),
        "dobBs" TEXT NOT NULL DEFAULT '',
        "ethnicity" TEXT NOT NULL DEFAULT '',
        "caste" TEXT NOT NULL DEFAULT '',
        "religion" TEXT NOT NULL DEFAULT '',
        "motherTongue" TEXT NOT NULL DEFAULT '',
        "nationality" TEXT NOT NULL DEFAULT 'Nepali',
        "citizenshipNo" TEXT NOT NULL DEFAULT '',
        "disability" BOOLEAN NOT NULL DEFAULT false,
        "disabilityType" TEXT NOT NULL DEFAULT '',
        "province" TEXT NOT NULL DEFAULT '',
        "district" TEXT NOT NULL DEFAULT '',
        "municipality" TEXT NOT NULL DEFAULT '',
        "ward" TEXT NOT NULL DEFAULT '',
        "tole" TEXT NOT NULL DEFAULT '',
        "tempAddress" TEXT NOT NULL DEFAULT '',
        "phone" TEXT NOT NULL DEFAULT '',
        "email" TEXT NOT NULL DEFAULT '',
        "fatherName" TEXT NOT NULL DEFAULT '',
        "motherName" TEXT NOT NULL DEFAULT '',
        "guardianName" TEXT NOT NULL DEFAULT '',
        "guardianRelation" TEXT NOT NULL DEFAULT '',
        "guardianPhone" TEXT NOT NULL DEFAULT '',
        "guardianOccupation" TEXT NOT NULL DEFAULT '',
        "programId" TEXT,
        "departmentId" TEXT,
        "term" INTEGER NOT NULL DEFAULT 1,
        "batch" TEXT NOT NULL DEFAULT '',
        "rollNo" TEXT NOT NULL DEFAULT '',
        "section" TEXT NOT NULL DEFAULT '',
        "shift" TEXT NOT NULL DEFAULT '',
        "tuRegNo" TEXT NOT NULL DEFAULT '',
        "symbolNo" TEXT NOT NULL DEFAULT '',
        "admissionDate" TIMESTAMP(3),
        "status" "StudentStatus" NOT NULL DEFAULT 'active',
        "scholarship" TEXT NOT NULL DEFAULT 'none',
        "scholarshipName" TEXT NOT NULL DEFAULT '',
        "prevSchool" TEXT NOT NULL DEFAULT '',
        "prevBoard" TEXT NOT NULL DEFAULT '',
        "prevGrade" TEXT NOT NULL DEFAULT '',
        "prevPassedYear" TEXT NOT NULL DEFAULT '',
        "photo" JSONB,
        "remarks" TEXT NOT NULL DEFAULT '',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Student_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Staff" (
        "id" TEXT NOT NULL,
        "slug" TEXT NOT NULL,
        "staffCode" TEXT NOT NULL DEFAULT '',
        "name" TEXT NOT NULL,
        "nameNp" TEXT NOT NULL DEFAULT '',
        "post" TEXT NOT NULL DEFAULT '',
        "departmentId" TEXT,
        "type" "StaffType" NOT NULL DEFAULT 'teaching',
        "employment" "EmploymentType" NOT NULL DEFAULT 'permanent',
        "status" "StaffStatus" NOT NULL DEFAULT 'active',
        "gender" "Gender" NOT NULL DEFAULT 'male',
        "dateOfBirth" TIMESTAMP(3),
        "ethnicity" TEXT NOT NULL DEFAULT '',
        "disability" BOOLEAN NOT NULL DEFAULT false,
        "qualification" TEXT NOT NULL DEFAULT '',
        "qualificationLevel" TEXT NOT NULL DEFAULT '',
        "specialization" TEXT NOT NULL DEFAULT '',
        "joinDate" TIMESTAMP(3),
        "leftDate" TIMESTAMP(3),
        "citizenshipNo" TEXT NOT NULL DEFAULT '',
        "panNo" TEXT NOT NULL DEFAULT '',
        "address" TEXT NOT NULL DEFAULT '',
        "email" TEXT NOT NULL DEFAULT '',
        "phone" TEXT NOT NULL DEFAULT '',
        "photo" JSONB,
        "order" INTEGER NOT NULL DEFAULT 0,
        "published" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Staff_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "AttendanceSession" (
        "id" TEXT NOT NULL,
        "key" TEXT NOT NULL,
        "date" DATE NOT NULL,
        "programId" TEXT NOT NULL,
        "term" INTEGER NOT NULL,
        "section" TEXT NOT NULL DEFAULT '',
        "subjectId" TEXT,
        "takenBy" TEXT NOT NULL DEFAULT '',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "AttendanceSession_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "AttendanceRecord" (
        "id" TEXT NOT NULL,
        "sessionId" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "status" "AttendanceStatus" NOT NULL DEFAULT 'present',
        "remarks" TEXT NOT NULL DEFAULT '',

        CONSTRAINT "AttendanceRecord_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "StaffAttendance" (
        "id" TEXT NOT NULL,
        "staffId" TEXT NOT NULL,
        "date" DATE NOT NULL,
        "status" "AttendanceStatus" NOT NULL DEFAULT 'present',
        "checkIn" TEXT NOT NULL DEFAULT '',
        "checkOut" TEXT NOT NULL DEFAULT '',
        "remarks" TEXT NOT NULL DEFAULT '',

        CONSTRAINT "StaffAttendance_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Exam" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "type" "ExamType" NOT NULL DEFAULT 'terminal',
        "programId" TEXT NOT NULL,
        "term" INTEGER NOT NULL,
        "academicYearId" TEXT,
        "startDate" TIMESTAMP(3),
        "resultPublished" BOOLEAN NOT NULL DEFAULT false,
        "remarks" TEXT NOT NULL DEFAULT '',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Exam_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "Mark" (
        "id" TEXT NOT NULL,
        "examId" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "subjectId" TEXT NOT NULL,
        "theory" DOUBLE PRECISION,
        "practical" DOUBLE PRECISION,
        "absent" BOOLEAN NOT NULL DEFAULT false,
        "enteredBy" TEXT NOT NULL DEFAULT '',
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Mark_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "FeeHead" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
        "departmentId" TEXT,
        "level" TEXT NOT NULL DEFAULT '',
        "order" INTEGER NOT NULL DEFAULT 0,
        "published" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "FeeHead_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "FeeReceipt" (
        "id" TEXT NOT NULL,
        "billNo" TEXT NOT NULL,
        "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "studentId" TEXT,
        "studentName" TEXT NOT NULL,
        "studentCode" TEXT NOT NULL DEFAULT '',
        "program" TEXT NOT NULL DEFAULT '',
        "departmentId" TEXT,
        "departmentName" TEXT NOT NULL DEFAULT '',
        "heading" TEXT NOT NULL DEFAULT 'Fee',
        "lines" JSONB NOT NULL DEFAULT '[]',
        "subTotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
        "scholarship" DECIMAL(12,2) NOT NULL DEFAULT 0,
        "previousBalance" DECIMAL(12,2) NOT NULL DEFAULT 0,
        "rebate" DECIMAL(12,2) NOT NULL DEFAULT 0,
        "total" DECIMAL(12,2) NOT NULL DEFAULT 0,
        "paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
        "advance" DECIMAL(12,2) NOT NULL DEFAULT 0,
        "amountInWords" TEXT NOT NULL DEFAULT '',
        "paymentMethod" TEXT NOT NULL DEFAULT 'Cash',
        "bank" TEXT NOT NULL DEFAULT '',
        "depositedBy" TEXT NOT NULL DEFAULT 'self',
        "remarks" TEXT NOT NULL DEFAULT '',
        "receivedBy" TEXT NOT NULL DEFAULT '',
        "voided" BOOLEAN NOT NULL DEFAULT false,
        "voidReason" TEXT NOT NULL DEFAULT '',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "FeeReceipt_pkey" PRIMARY KEY ("id")
    );

    -- CreateIndex
    CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

    -- CreateIndex
    CREATE UNIQUE INDEX "User_staffId_key" ON "User"("staffId");

    -- CreateIndex
    CREATE UNIQUE INDEX "Notice_slug_key" ON "Notice"("slug");

    -- CreateIndex
    CREATE INDEX "Notice_published_pinned_publishedAt_idx" ON "Notice"("published", "pinned", "publishedAt");

    -- CreateIndex
    CREATE UNIQUE INDEX "Department_slug_key" ON "Department"("slug");

    -- CreateIndex
    CREATE UNIQUE INDEX "Department_title_key" ON "Department"("title");

    -- CreateIndex
    CREATE UNIQUE INDEX "Program_slug_key" ON "Program"("slug");

    -- CreateIndex
    CREATE UNIQUE INDEX "Post_slug_key" ON "Post"("slug");

    -- CreateIndex
    CREATE INDEX "Post_type_published_publishedAt_idx" ON "Post"("type", "published", "publishedAt");

    -- CreateIndex
    CREATE UNIQUE INDEX "AcademicYear_name_key" ON "AcademicYear"("name");

    -- CreateIndex
    CREATE INDEX "Subject_programId_term_idx" ON "Subject"("programId", "term");

    -- CreateIndex
    CREATE UNIQUE INDEX "TeachingAssignment_staffId_subjectId_section_key" ON "TeachingAssignment"("staffId", "subjectId", "section");

    -- CreateIndex
    CREATE UNIQUE INDEX "Student_studentId_key" ON "Student"("studentId");

    -- CreateIndex
    CREATE INDEX "Student_programId_term_section_idx" ON "Student"("programId", "term", "section");

    -- CreateIndex
    CREATE INDEX "Student_departmentId_idx" ON "Student"("departmentId");

    -- CreateIndex
    CREATE INDEX "Student_status_idx" ON "Student"("status");

    -- CreateIndex
    CREATE UNIQUE INDEX "Staff_slug_key" ON "Staff"("slug");

    -- CreateIndex
    CREATE INDEX "Staff_type_status_idx" ON "Staff"("type", "status");

    -- CreateIndex
    CREATE UNIQUE INDEX "AttendanceSession_key_key" ON "AttendanceSession"("key");

    -- CreateIndex
    CREATE INDEX "AttendanceSession_programId_term_date_idx" ON "AttendanceSession"("programId", "term", "date");

    -- CreateIndex
    CREATE INDEX "AttendanceRecord_studentId_idx" ON "AttendanceRecord"("studentId");

    -- CreateIndex
    CREATE UNIQUE INDEX "AttendanceRecord_sessionId_studentId_key" ON "AttendanceRecord"("sessionId", "studentId");

    -- CreateIndex
    CREATE INDEX "StaffAttendance_date_idx" ON "StaffAttendance"("date");

    -- CreateIndex
    CREATE UNIQUE INDEX "StaffAttendance_staffId_date_key" ON "StaffAttendance"("staffId", "date");

    -- CreateIndex
    CREATE INDEX "Exam_programId_term_idx" ON "Exam"("programId", "term");

    -- CreateIndex
    CREATE INDEX "Mark_examId_subjectId_idx" ON "Mark"("examId", "subjectId");

    -- CreateIndex
    CREATE UNIQUE INDEX "Mark_examId_studentId_subjectId_key" ON "Mark"("examId", "studentId", "subjectId");

    -- CreateIndex
    CREATE UNIQUE INDEX "FeeReceipt_billNo_key" ON "FeeReceipt"("billNo");

    -- CreateIndex
    CREATE INDEX "FeeReceipt_departmentId_date_idx" ON "FeeReceipt"("departmentId", "date");

    -- CreateIndex
    CREATE INDEX "FeeReceipt_studentId_idx" ON "FeeReceipt"("studentId");

    -- AddForeignKey
    ALTER TABLE "User" ADD CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "User" ADD CONSTRAINT "User_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "Program" ADD CONSTRAINT "Program_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "Subject" ADD CONSTRAINT "Subject_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "TeachingAssignment" ADD CONSTRAINT "TeachingAssignment_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "TeachingAssignment" ADD CONSTRAINT "TeachingAssignment_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "Student" ADD CONSTRAINT "Student_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "Student" ADD CONSTRAINT "Student_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "Staff" ADD CONSTRAINT "Staff_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "AttendanceSession" ADD CONSTRAINT "AttendanceSession_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "AttendanceSession" ADD CONSTRAINT "AttendanceSession_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AttendanceSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "StaffAttendance" ADD CONSTRAINT "StaffAttendance_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "Exam" ADD CONSTRAINT "Exam_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "Exam" ADD CONSTRAINT "Exam_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "AcademicYear"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "Mark" ADD CONSTRAINT "Mark_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "Mark" ADD CONSTRAINT "Mark_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "Mark" ADD CONSTRAINT "Mark_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "FeeHead" ADD CONSTRAINT "FeeHead_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "FeeReceipt" ADD CONSTRAINT "FeeReceipt_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "FeeReceipt" ADD CONSTRAINT "FeeReceipt_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
