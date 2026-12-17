# API Conventions

## Base & Versioning
- **Health probes**: `GET /health`, `GET /api/health`, `GET /health/ready` (anonymous, never expose connection strings, credentials, or exception messages).
- **Versioned API routes**: `/api/v1/...` for all application endpoints starting in Phase 1.

## Request & Response Contracts
- **DTOs only**: Never serialize EF Core entities directly from controllers.
- **Validation**: Validate all inputs server-side (and with Zod + React Hook Form on the client).
- **Error format**: Return RFC `ProblemDetails` (`400`, `401`, `403`, `404`, `409`, `429`, `500`, `503`) with `correlationId`; never return stack traces.
- **Correlation**: Honor safe `X-Correlation-Id` request headers or generate a correlation ID per request and return it in the `X-Correlation-Id` response header.
- **Pagination & Sorting**: Use `page` / `pageSize` (bounded maximum page size) and explicit whitelisted sort fields on list endpoints.
- **Timestamps**: Use UTC ISO 8601 timestamps across all API payloads; convert to company timezone for display.

## Implemented Phase 1 Strong Auth Endpoints
- `GET /api/v1/auth/setup-status` — Reports whether initial `CompanyAdmin` bootstrap is required (`requiresInitialAdmin`).
- `POST /api/v1/auth/bootstrap-admin` — Creates the very first `CompanyAdmin` when no users exist (`409` once initialized, rate-limited).
- `POST /api/v1/auth/register` — Self-registers a new user with a selected role (`CompanyAdmin` permitted only when 0 users exist; `403` afterwards; `409` on duplicate email, rate-limited).
- `GET /api/v1/dashboard/summary` — Returns role-scoped dashboard capabilities, session count, and `CompanyAdmin`-only user metrics (`null` for non-admin roles).
- `POST /api/v1/auth/login` — Authenticates credentials, enforces lockout (`5` failures / `15` min) & `IsActive`, issues 15-min JWT + rotated hashed refresh token + `HttpOnly` cookie (rate-limited).
- `POST /api/v1/auth/refresh` — Validates SHA-256 hashed refresh token (body or `HttpOnly` cookie), rotates pair, detects token reuse and revokes all active sessions (rate-limited).
- `POST /api/v1/auth/logout` — Revokes active refresh token(s) and clears `HttpOnly` cookie (`204 No Content`).
- `GET /api/v1/auth/me` — Returns authenticated active user profile and roles (`401` if unauthenticated, expired, or deactivated).
- `POST /api/v1/auth/change-password` — Validates current password, updates password, and revokes all active refresh tokens (`204 No Content`).
- `GET /api/v1/auth/users`, `POST /api/v1/auth/users`, `PATCH /api/v1/auth/users/{id}/status` — `CompanyAdmin`-only (`403` for non-admin roles) paginated user listing, provisioning across all 5 blueprint roles, and immediate account activation/deactivation.

## Implemented Phase 2 Company & Workforce Endpoints
- `GET /api/v1/company`, `PUT /api/v1/company` — Reads company profile/locale defaults (internal roles; `403` for `Client`) and updates company profile (`CompanyAdmin` only).
- `GET /api/v1/departments`, `POST /api/v1/departments`, `PUT /api/v1/departments/{id}`, `PATCH /api/v1/departments/{id}/status` — Lists company departments with active employee counts and lets `CompanyAdmin` create/edit/toggle activation (`409` on duplicate code).
- `GET /api/v1/employees`, `GET /api/v1/employees/{id}`, `POST /api/v1/employees`, `PUT /api/v1/employees/{id}`, `PATCH /api/v1/employees/{id}/status` — Paginated, searchable, sortable workforce directory (`CompanyAdmin`/`ProjectManager`/`Supervisor` read; `CompanyAdmin` create/edit/soft-deactivate while preserving records and rejecting `Client` login user links).
- `GET /api/v1/teams`, `GET /api/v1/teams/{id}`, `POST /api/v1/teams`, `PUT /api/v1/teams/{id}`, `POST /api/v1/teams/{id}/members`, `PATCH /api/v1/teams/{id}/members/{memberId}/end` — Team management and time-bounded crew assignments (`CompanyAdmin`/`ProjectManager` write, `Supervisor` read), blocking overlapping duplicate memberships (`409`) and surfacing concurrent cross-team workload warnings.

## Implemented Phase 3 Projects, Clients & Milestones Endpoints
- `GET /api/v1/clients`, `POST /api/v1/clients`, `PUT /api/v1/clients/{id}`, `PATCH /api/v1/clients/{id}/status`, `POST /api/v1/clients/{id}/users`, `DELETE /api/v1/clients/{id}/users/{userId}` — `CompanyAdmin`/`ProjectManager` management of client organizations and strict `Client`-role user portal mappings.
- `GET /api/v1/projects`, `GET /api/v1/projects/{id}`, `POST /api/v1/projects`, `PUT /api/v1/projects/{id}`, `PATCH /api/v1/projects/{id}/status` — Resource-scoped project listing & CRUD (`CompanyAdmin` sees all; `ProjectManager`/`Supervisor`/`Worker` see assigned/managed projects; `Client` sees only non-archived linked client projects with masked budget & member roster) plus state-machine transitions (`Planning`, `Active`, `OnHold`, `Completed`, `Cancelled`, `Archived`).
- `POST /api/v1/projects/{id}/members`, `DELETE /api/v1/projects/{id}/members/{memberId}` — Add/remove authorized active employees on project rosters (`CompanyAdmin` or assigned project `Manager`).
- `POST /api/v1/projects/{id}/milestones`, `PATCH /api/v1/projects/{id}/milestones/{milestoneId}`, `POST /api/v1/projects/{id}/milestones/{milestoneId}/client-review` — Milestone delivery tracking and scoped `Client` approval/feedback workflow.
