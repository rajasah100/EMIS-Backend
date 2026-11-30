-- AlterTable
ALTER TABLE "Setting" ADD COLUMN     "admissionOpen" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "admissionSteps" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "admissionText" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "admissionTitle" TEXT NOT NULL DEFAULT 'Admissions are open',
ADD COLUMN     "reasons" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "testimonials" JSONB NOT NULL DEFAULT '[]';
