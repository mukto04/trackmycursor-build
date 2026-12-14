import { prisma } from '@/lib/prisma';

export interface DepartmentItem {
  id: string;
  name: string;
  createdAt: string;
}

export interface CompanyDepartmentsState {
  departments: DepartmentItem[];
  assignments: Record<string, string>; // userId -> departmentId
}

function settingKey(companyId: string) {
  return `company_departments_${companyId}`;
}

function makeDeptId() {
  return `dept_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export async function getCompanyDepartments(companyId: string): Promise<CompanyDepartmentsState> {
  if (!companyId) return { departments: [], assignments: {} };
  try {
    const row = await prisma.setting.findUnique({
      where: { key: settingKey(companyId) },
    });
    if (!row?.value) return { departments: [], assignments: {} };
    const parsed = JSON.parse(row.value) as Partial<CompanyDepartmentsState>;
    const departments = Array.isArray(parsed.departments)
      ? parsed.departments.filter(
          (d): d is DepartmentItem =>
            Boolean(d && typeof d.id === 'string' && typeof d.name === 'string' && d.name.trim())
        )
      : [];
    const validIds = new Set(departments.map((d) => d.id));
    const rawAssign =
      parsed.assignments && typeof parsed.assignments === 'object' ? parsed.assignments : {};
    const assignments: Record<string, string> = {};
    for (const [uid, did] of Object.entries(rawAssign)) {
      if (typeof did === 'string' && validIds.has(did)) {
        assignments[uid] = did;
      }
    }
    return { departments, assignments };
  } catch {
    return { departments: [], assignments: {} };
  }
}

async function saveCompanyDepartments(companyId: string, state: CompanyDepartmentsState) {
  const key = settingKey(companyId);
  const value = JSON.stringify(state);
  await prisma.setting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

export async function createCompanyDepartment(
  companyId: string,
  rawName: string
): Promise<{ ok: boolean; error?: string; department?: DepartmentItem; state: CompanyDepartmentsState }> {
  const name = String(rawName || '').trim().slice(0, 60);
  const state = await getCompanyDepartments(companyId);
  if (!name) {
    return { ok: false, error: 'Department name is required.', state };
  }
  const duplicate = state.departments.some((d) => d.name.toLowerCase() === name.toLowerCase());
  if (duplicate) {
    return { ok: false, error: 'A department with this name already exists.', state };
  }
  const department: DepartmentItem = {
    id: makeDeptId(),
    name,
    createdAt: new Date().toISOString(),
  };
  const nextState: CompanyDepartmentsState = {
    departments: [...state.departments, department].sort((a, b) => a.name.localeCompare(b.name)),
    assignments: state.assignments,
  };
  await saveCompanyDepartments(companyId, nextState);
  return { ok: true, department, state: nextState };
}

export async function renameCompanyDepartment(
  companyId: string,
  departmentId: string,
  rawName: string
): Promise<{ ok: boolean; error?: string; state: CompanyDepartmentsState }> {
  const name = String(rawName || '').trim().slice(0, 60);
  const state = await getCompanyDepartments(companyId);
  if (!name) return { ok: false, error: 'Department name is required.', state };
  const target = state.departments.find((d) => d.id === departmentId);
  if (!target) return { ok: false, error: 'Department not found.', state };
  const duplicate = state.departments.some(
    (d) => d.id !== departmentId && d.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) return { ok: false, error: 'Another department already uses this name.', state };

  const nextState: CompanyDepartmentsState = {
    departments: state.departments
      .map((d) => (d.id === departmentId ? { ...d, name } : d))
      .sort((a, b) => a.name.localeCompare(b.name)),
    assignments: state.assignments,
  };
  await saveCompanyDepartments(companyId, nextState);
  return { ok: true, state: nextState };
}

export async function deleteCompanyDepartment(
  companyId: string,
  departmentId: string
): Promise<{ ok: boolean; state: CompanyDepartmentsState }> {
  const state = await getCompanyDepartments(companyId);
  const departments = state.departments.filter((d) => d.id !== departmentId);
  const assignments: Record<string, string> = {};
  for (const [uid, did] of Object.entries(state.assignments)) {
    if (did !== departmentId) assignments[uid] = did;
  }
  const nextState: CompanyDepartmentsState = { departments, assignments };
  await saveCompanyDepartments(companyId, nextState);
  return { ok: true, state: nextState };
}

export async function assignEmployeeDepartment(
  companyId: string,
  userId: string,
  departmentId: string | null | undefined
): Promise<{ ok: boolean; state: CompanyDepartmentsState }> {
  const state = await getCompanyDepartments(companyId);
  const nextAssignments = { ...state.assignments };
  const cleanDept = String(departmentId || '').trim();
  if (cleanDept && state.departments.some((d) => d.id === cleanDept)) {
    nextAssignments[userId] = cleanDept;
  } else {
    delete nextAssignments[userId];
  }
  const nextState: CompanyDepartmentsState = {
    departments: state.departments,
    assignments: nextAssignments,
  };
  await saveCompanyDepartments(companyId, nextState);
  return { ok: true, state: nextState };
}
