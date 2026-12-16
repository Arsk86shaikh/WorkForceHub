# Project Requirements & Implementation Plan

WorkForceHub is a multi-role construction and workforce management platform built with React + TypeScript + Tailwind CSS v4 + ASP.NET Core Web API (.NET 10) + Supabase PostgreSQL (EF Core + Npgsql).

## Functional Modules (FR-01 to FR-12)
- **FR-01**: Authentication, strong password hashing, short-lived JWTs, hashed/rotated/revocable refresh tokens, lockout, activation/deactivation, and role + resource authorization.
- **FR-02 / FR-03**: Company, departments, designations, employees (soft deactivation), teams, and availability/workload.
- **FR-04 / FR-05**: Projects, milestones, state transition validation, tasks, assignments (project members only), subtasks, comments, status history, manager review/rejection, computed overdue status.
- **FR-06**: Server-timestamp attendance check-in/out (prevent duplicates/invalid check-out) and leave approval workflows.
- **FR-07**: Client portal with explicit project-linked visibility and optional milestone approvals.
- **FR-08 / FR-09**: Persistent notifications + SignalR real-time updates; private Supabase Storage documents with size/MIME checks and short-lived authorized access.
- **FR-10 / FR-11 / FR-12**: Role-specific dashboards & authorized CSV/Excel/PDF exports, project expenses/budgets, and audit logs/company settings.

## Phased Delivery Roadmap
1. **Phase 0 — Foundation (Done)**: Clean Architecture scaffold, Tailwind v4, health probes, `ProblemDetails`, correlation IDs, Serilog, CORS, Swagger, config templates, and baseline integration tests.
2. **Phase 1 — Identity & Strong Auth (Done)**: Identity schema (`workforce`), `InitialCreate` migration applied to Supabase, JWT + rotated hashed refresh tokens, lockout, rate limiting, `auth/me`, admin user creation/deactivation, Construction & Workforce login/admin/security UI, and auth unit + integration tests.
3. **Phase 2 — Company & Workforce**: Companies, departments, employees, teams, memberships, role-restricted CRUD + UI.
4. **Phase 3 — Projects, Clients & Milestones**: Clients, projects, unique project codes, project members, milestones, resource-level authorization.
5. **Phase 4 — Tasks & Approvals**: Tasks, eligible-member assignment, status transition rules, comments, status history, overdue calculation.
6. **Phase 5 — Attendance & Leave**: Check-in/out sessions, monthly summaries, leave requests & manager approvals.
7. **Phase 6 — Realtime & Private Storage**: SignalR notifications (persist-before-broadcast) and private Supabase Storage file upload/download.
8. **Phase 7 — Reporting & Dashboards**: Role-scoped KPIs, filtered reports, authorized exports.
9. **Phase 8 — Hardening & Extended Workflows**: Audit logs, client portal, expenses/budgets, security review, deployment configuration.
