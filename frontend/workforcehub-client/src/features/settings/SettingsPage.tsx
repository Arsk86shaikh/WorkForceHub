import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, Layers3, Pencil, Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { DetailDrawer } from '../../components/ui/DetailDrawer';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import type { Department } from '../../types/workforce';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { SecuritySettingsPage } from '../auth/SecuritySettingsPage';
import { useAuth } from '../auth/useAuth';
import { workforceApi } from '../employees/workforceApi';

const companySchema = z.object({
  name: z.string().trim().min(2, 'Company name is required.').max(150),
  registrationDetails: z.string().max(80).optional().or(z.literal('')),
  timezone: z.string().trim().min(2, 'Timezone is required.').max(64),
  currency: z.string().trim().min(3, 'Use a 3-letter currency code.').max(10),
  primaryLocation: z.string().max(150).optional().or(z.literal('')),
  contactEmail: z.union([z.email('Enter a valid email address.'), z.literal('')]),
});

const departmentSchema = z.object({
  code: z.string().trim().min(2, 'Department code is required.').max(30),
  name: z.string().trim().min(2, 'Department name is required.').max(120),
  description: z.string().max(300).optional().or(z.literal('')),
});

type CompanyFormValues = z.infer<typeof companySchema>;
type DepartmentFormValues = z.infer<typeof departmentSchema>;

export function SettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const primaryRole = user?.roles[0] ?? 'Worker';
  const isAdmin = user?.roles.includes('CompanyAdmin') ?? false;
  const isInternalUser = primaryRole !== 'Client';

  const [editingCompany, setEditingCompany] = useState(false);
  const [companySaved, setCompanySaved] = useState(false);
  const [companyError, setCompanyError] = useState<ParsedApiError | null>(null);

  const [deptDrawerOpen, setDeptDrawerOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [deptError, setDeptError] = useState<ParsedApiError | null>(null);

  const companyQuery = useQuery({
    queryKey: ['company-profile'],
    queryFn: workforceApi.getCompany,
    enabled: isInternalUser,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'all'],
    queryFn: () => workforceApi.listDepartments(true),
    enabled: isInternalUser,
  });

  const companyForm = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      name: '',
      registrationDetails: '',
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      primaryLocation: '',
      contactEmail: '',
    },
  });

  const deptForm = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: { code: '', name: '', description: '' },
  });

  const updateCompanyMutation = useMutation({
    mutationFn: workforceApi.updateCompany,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['company-profile'] });
      setCompanyError(null);
      setEditingCompany(false);
      setCompanySaved(true);
    },
    onError: (err) => {
      setCompanySaved(false);
      setCompanyError(parseApiError(err, 'Could not update company profile.'));
    },
  });

  const saveDepartmentMutation = useMutation({
    mutationFn: (payload: DepartmentFormValues) => {
      const normalized = {
        code: payload.code,
        name: payload.name,
        description: payload.description?.trim() ? payload.description.trim() : null,
      };
      return editingDepartment
        ? workforceApi.updateDepartment(editingDepartment.id, normalized)
        : workforceApi.createDepartment(normalized);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['departments'] });
      setDeptError(null);
      setDeptDrawerOpen(false);
      setEditingDepartment(null);
    },
    onError: (err) => {
      setDeptError(parseApiError(err, 'Could not save department.'));
    },
  });

  const toggleDeptMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      workforceApi.updateDepartmentStatus(id, isActive),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
  });

  function startEditingCompany() {
    if (!companyQuery.data) return;
    setCompanySaved(false);
    setCompanyError(null);
    companyForm.reset({
      name: companyQuery.data.name,
      registrationDetails: companyQuery.data.registrationDetails ?? '',
      timezone: companyQuery.data.timezone,
      currency: companyQuery.data.currency,
      primaryLocation: companyQuery.data.primaryLocation ?? '',
      contactEmail: companyQuery.data.contactEmail ?? '',
    });
    setEditingCompany(true);
  }

  function openCreateDepartment() {
    setEditingDepartment(null);
    setDeptError(null);
    deptForm.reset({ code: '', name: '', description: '' });
    setDeptDrawerOpen(true);
  }

  function openEditDepartment(dept: Department) {
    setEditingDepartment(dept);
    setDeptError(null);
    deptForm.reset({
      code: dept.code,
      name: dept.name,
      description: dept.description ?? '',
    });
    setDeptDrawerOpen(true);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage company profile, departments, account password, and active session security."
      />

      {isInternalUser && (
        <>
          <Card>
            <CardHeader
              title="Company Profile & Governance Defaults"
              description="Central organization details, regional timezone, and reporting currency"
              action={
                isAdmin && companyQuery.data && !editingCompany ? (
                  <Button variant="secondary" size="sm" onClick={startEditingCompany}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Company
                  </Button>
                ) : (
                  <Building2 className="h-4 w-4 text-[#64748B]" />
                )
              }
            />

            {companyQuery.isLoading ? (
              <div className="p-5">
                <LoadingState message="Loading company profile..." />
              </div>
            ) : companyQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  title="Could not load company settings"
                  message={parseApiError(companyQuery.error).detail}
                  onRetry={() => void companyQuery.refetch()}
                />
              </div>
            ) : editingCompany && isAdmin ? (
              <form
                onSubmit={companyForm.handleSubmit((values) =>
                  updateCompanyMutation.mutate({
                    name: values.name,
                    registrationDetails: values.registrationDetails || null,
                    timezone: values.timezone,
                    currency: values.currency,
                    primaryLocation: values.primaryLocation || null,
                    contactEmail: values.contactEmail || null,
                  }),
                )}
                className="space-y-4 p-5"
                noValidate
              >
                {companyError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                    <div className="font-semibold">{companyError.title}</div>
                    <div>{companyError.detail}</div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#172B4D]">
                      Company Name
                    </label>
                    <input
                      type="text"
                      {...companyForm.register('name')}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                    />
                    {companyForm.formState.errors.name && (
                      <p className="mt-1 text-xs text-rose-700">
                        {companyForm.formState.errors.name.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172B4D]">
                      Registration ID
                    </label>
                    <input
                      type="text"
                      {...companyForm.register('registrationDetails')}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172B4D]">
                      Default Timezone
                    </label>
                    <input
                      type="text"
                      {...companyForm.register('timezone')}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                    />
                    {companyForm.formState.errors.timezone && (
                      <p className="mt-1 text-xs text-rose-700">
                        {companyForm.formState.errors.timezone.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172B4D]">
                      Currency Code
                    </label>
                    <input
                      type="text"
                      {...companyForm.register('currency')}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                    />
                    {companyForm.formState.errors.currency && (
                      <p className="mt-1 text-xs text-rose-700">
                        {companyForm.formState.errors.currency.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172B4D]">
                      Primary Work Location
                    </label>
                    <input
                      type="text"
                      {...companyForm.register('primaryLocation')}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172B4D]">
                      Operations Contact Email
                    </label>
                    <input
                      type="email"
                      {...companyForm.register('contactEmail')}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                    />
                    {companyForm.formState.errors.contactEmail && (
                      <p className="mt-1 text-xs text-rose-700">
                        {companyForm.formState.errors.contactEmail.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setEditingCompany(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={updateCompanyMutation.isPending}
                  >
                    {updateCompanyMutation.isPending ? 'Saving...' : 'Save Company Profile'}
                  </Button>
                </div>
              </form>
            ) : companyQuery.data ? (
              <div className="space-y-4 p-5">
                {companySaved && (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Company profile saved successfully.
                  </div>
                )}
                <dl className="grid gap-4 text-xs sm:grid-cols-3">
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <dt className="text-[#64748B]">Company Name</dt>
                    <dd className="mt-1 font-semibold text-[#172B4D]">{companyQuery.data.name}</dd>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <dt className="text-[#64748B]">Registration ID</dt>
                    <dd className="mt-1 font-semibold text-[#172B4D]">
                      {companyQuery.data.registrationDetails ?? 'Not set'}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <dt className="text-[#64748B]">Default Timezone</dt>
                    <dd className="mt-1 font-semibold text-[#172B4D]">
                      {companyQuery.data.timezone}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <dt className="text-[#64748B]">Reporting Currency</dt>
                    <dd className="mt-1 font-semibold text-[#172B4D]">
                      {companyQuery.data.currency}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <dt className="text-[#64748B]">Primary HQ Location</dt>
                    <dd className="mt-1 font-semibold text-[#172B4D]">
                      {companyQuery.data.primaryLocation ?? 'Not set'}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <dt className="text-[#64748B]">Operations Email</dt>
                    <dd className="mt-1 font-semibold text-[#172B4D]">
                      {companyQuery.data.contactEmail ?? 'Not set'}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : null}
          </Card>

          <Card>
            <CardHeader
              title="Departments"
              description="Active organizational divisions used across employee records and crews"
              action={
                isAdmin ? (
                  <Button variant="primary" size="sm" onClick={openCreateDepartment}>
                    <Plus className="h-3.5 w-3.5" />
                    Add Department
                  </Button>
                ) : (
                  <Layers3 className="h-4 w-4 text-[#64748B]" />
                )
              }
            />

            {departmentsQuery.isLoading ? (
              <div className="p-5">
                <LoadingState message="Loading departments..." />
              </div>
            ) : departmentsQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  title="Could not load departments"
                  message={parseApiError(departmentsQuery.error).detail}
                  onRetry={() => void departmentsQuery.refetch()}
                />
              </div>
            ) : !departmentsQuery.data || departmentsQuery.data.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No departments configured yet"
                  description="Create your first company department to organize employees and site crews."
                  action={
                    isAdmin ? (
                      <Button variant="primary" size="sm" onClick={openCreateDepartment}>
                        <Plus className="h-3.5 w-3.5" />
                        Add Department
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {departmentsQuery.data.map((dept) => (
                  <div
                    key={dept.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-xs font-semibold text-[#0D9488]">
                          {dept.code}
                        </span>
                        <span className="text-sm font-semibold text-[#172B4D]">{dept.name}</span>
                        <Badge variant={dept.isActive ? 'success' : 'neutral'}>
                          {dept.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {dept.description ?? 'No description'} ·{' '}
                        <span className="tabular-nums">{dept.activeEmployeeCount}</span> active
                        employee(s)
                      </p>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditDepartment(dept)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={toggleDeptMutation.isPending}
                          onClick={() =>
                            toggleDeptMutation.mutate({ id: dept.id, isActive: !dept.isActive })
                          }
                        >
                          {dept.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <DetailDrawer
            open={deptDrawerOpen}
            title={editingDepartment ? 'Edit Department' : 'Create Department'}
            subtitle="Company Structure"
            onClose={() => setDeptDrawerOpen(false)}
          >
            <form
              onSubmit={deptForm.handleSubmit((values) => saveDepartmentMutation.mutate(values))}
              className="space-y-4"
              noValidate
            >
              {deptError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  <div className="font-semibold">{deptError.title}</div>
                  <div>{deptError.detail}</div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#172B4D]">
                  Department Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. CIVIL"
                  {...deptForm.register('code')}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm uppercase text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
                {deptForm.formState.errors.code && (
                  <p className="mt-1 text-xs text-rose-700">
                    {deptForm.formState.errors.code.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172B4D]">
                  Department Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Civil Engineering"
                  {...deptForm.register('name')}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
                {deptForm.formState.errors.name && (
                  <p className="mt-1 text-xs text-rose-700">
                    {deptForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172B4D]">Description</label>
                <textarea
                  rows={3}
                  placeholder="Scope and primary site responsibilities..."
                  {...deptForm.register('description')}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setDeptDrawerOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={saveDepartmentMutation.isPending}
                >
                  {saveDepartmentMutation.isPending
                    ? 'Saving...'
                    : editingDepartment
                      ? 'Save Changes'
                      : 'Create Department'}
                </Button>
              </div>
            </form>
          </DetailDrawer>
        </>
      )}

      <SecuritySettingsPage embedded />
    </div>
  );
}
