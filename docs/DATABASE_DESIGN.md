# Database Design

## Database & Connection Conventions

- **Engine**: Supabase-managed PostgreSQL accessed exclusively from `WorkForceHub.Infrastructure` via EF Core 10 + `Npgsql.EntityFrameworkCore.PostgreSQL`.
- **Schema**: `workforce` (`HasDefaultSchema("workforce")`) with consistent `snake_case` table and column names.
- **Migration Ownership**: EF Core migrations are the sole schema source of truth. Run `create schema if not exists workforce;` in Supabase SQL Editor once (or allow the migration to create it), then apply EF Core migrations.
- **Primary Keys & Timestamps**: UUID primary keys across domain entities, UTC `timestamptz` columns (`created_at`, `updated_at`), restrictive/soft-delete behavior for historical records, and indexes on `company_id`, `project_id`, `employee_id`, `status`, `due_at`, and `user_id`.
- **Supavisor Pooler Note**: Use Supabase Session Pooler (`port 5432`) for persistent ASP.NET Core connections and EF Core migrations (`SSL Mode=Require`). Store the real password only in `dotnet user-secrets` or deployment secrets.

## Initial Entity List (Planned Across Phases 1–8)

### Phase 1 — Identity & Strong Auth
- `AspNetUsers` (`ApplicationUser`): Identity user ID (UUID), email, password hash, lockout, `is_active`, `full_name`, timestamps.
- `AspNetRoles` / `AspNetUserRoles` (`ApplicationRole`): `CompanyAdmin`, `ProjectManager`, `Supervisor`, `Worker`, `Client`.
- `RefreshTokens`: `id`, `user_id`, `token_hash` (SHA-256 hashed, never plaintext), `expires_at`, `created_at`, `revoked_at`, `replaced_by_token_hash`, `created_by_ip`.

### Phase 2 — Company & Workforce
- `Companies`: `id`, `name`, `registration_details`, `timezone`, `currency`, `created_at`, `updated_at`.
- `Departments`: `id`, `company_id`, `name`, `code`, `active`, `created_at`, `updated_at`.
- `Employees`: `id`, `company_id`, `user_id`, `employee_code` (unique per company), `department_id`, `manager_employee_id`, `designation`, `status`.
- `Teams` & `TeamMembers`: `id`, `company_id`, `name`, `team_lead_employee_id`, `start_date`, `end_date`.

### Phase 3 — Projects, Clients & Milestones
- `Clients` & `ClientUsers`: `id`, `company_id`, `name`, `contact_details`, `status`, client-user mapping.
- `Projects`: `id`, `company_id`, `client_id`, `project_code` (unique per company), `name`, `manager_employee_id`, `start_date`, `end_date`, `status`, `priority`, `budget`.
- `ProjectMembers`: `id`, `project_id`, `employee_id`, `project_role`, `joined_at`, `left_at`.
- `Milestones`: `id`, `project_id`, `name`, `due_date`, `status`, `completed_at`.

### Phase 4 — Tasks & Approvals
- `Tasks`: `id`, `project_id`, `parent_task_id`, `title`, `description`, `status`, `priority`, `due_at`, `created_by`.
- `TaskAssignments`, `TaskComments`, `TaskStatusHistory`.

### Phases 5–8 — Attendance, Leave, Notifications, Documents, Audit
- `Attendance`, `LeaveRequests`, `Notifications`, `Documents`, `AuditLogs` (plus project expenses in later phases).
