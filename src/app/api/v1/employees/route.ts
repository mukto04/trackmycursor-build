import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authenticateCompanyApiKey } from '@/lib/company-api';
import { getCompanyDepartments } from '@/lib/company-departments';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await authenticateCompanyApiKey(req);
  if (!auth) {
    return NextResponse.json(
      { error: 'Unauthorized. Pass Authorization: Bearer <tmc_live_key> or x-api-key header.' },
      { status: 401 }
    );
  }

  const [employees, deptState] = await Promise.all([
    prisma.user.findMany({
      where: { companyId: auth.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
      orderBy: { name: 'asc' },
      take: 500,
    }),
    getCompanyDepartments(auth.companyId),
  ]);

  const deptById = new Map(deptState.departments.map((d) => [d.id, d.name]));

  return NextResponse.json({
    ok: true,
    company: auth.companyName,
    count: employees.length,
    employees: employees.map((e) => {
      const departmentId = deptState.assignments[e.id] || null;
      return {
        id: e.id,
        name: e.name,
        email: e.email,
        role: e.role,
        department: departmentId ? deptById.get(departmentId) || null : null,
        createdAt: e.createdAt.toISOString(),
      };
    }),
  });
}
