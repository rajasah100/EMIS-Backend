import { authed } from '@/lib/http';
import { adminDashboard } from '@/lib/dashboard/admin';
import { emisDashboard } from '@/lib/dashboard/emis';
import { departmentDashboard } from '@/lib/dashboard/department';
import { teacherDashboard } from '@/lib/dashboard/teacher';
import { editorDashboard } from '@/lib/dashboard/editor';

/** One dashboard per role — each builder only queries what that role is allowed to see */
const builders = {
  admin: adminDashboard,
  emis: emisDashboard,
  department: departmentDashboard,
  teacher: teacherDashboard,
  editor: editorDashboard,
};

export const GET = authed('any', async (_req, { user }) => builders[user.role](user));
