# Architecture Decisions

## Clean Architecture Layers

- **WorkForceHub.Domain**: Entities, enums, value objects, and domain rules/interfaces. Must stay free of EF Core, HTTP, Supabase SDK, and UI dependencies.
- **WorkForceHub.Application**: Use cases, DTOs, validators, mapping, and service/repository interfaces. Must not depend on SQL/Npgsql providers or UI components.
- **WorkForceHub.Infrastructure**: `ApplicationDbContext`, EF Core entity mappings, ASP.NET Core Identity persistence, Npgsql PostgreSQL provider, repositories, and storage adapters.
- **WorkForceHub.API**: Controllers, authentication/authorization configuration, `CorrelationIdMiddleware`, `GlobalExceptionHandler` (`ProblemDetails`), SignalR hubs, Swagger/OpenAPI, and DI composition.

## Key Platform Decisions (MVP Baseline)

1. **Single Identity Authority**: ASP.NET Core Identity + short-lived JWT bearer access tokens (`15` min) + hashed, rotated, revocable refresh tokens. Supabase Auth is **not** used in this MVP.
2. **Backend-Only Database Access**: React communicates exclusively with `WorkForceHub.API` over HTTP/JSON (+ SignalR later). Browser clients never query Supabase tables directly and never receive database credentials, JWT signing keys, or Supabase `service_role` keys.
3. **Database Schema Ownership**: EF Core migrations are the single source of truth. Application and Identity tables use the dedicated `workforce` PostgreSQL schema (`HasDefaultSchema("workforce")`) with `snake_case` naming so Supabase system schemas (`public`, `auth`, `storage`) remain untouched.
4. **Supabase Connection Mode**: Persistent server-side ASP.NET Core connects to Supabase Supavisor **Session Pooler** (`port 5432`) via Npgsql with `SSL Mode=Require`.
5. **Observability & Error Handling**: Every request carries an `X-Correlation-Id` attached to Serilog `LogContext` and RFC `ProblemDetails` error responses; stack traces and credentials are never returned to clients or logged.

## Implementation Status

- **Phase 0 (Completed)**: Solution scaffold, Tailwind v4 + React Query + Axios shell, `GET /health`, `GET /api/health`, `GET /health/ready`, `CorrelationIdMiddleware`, `GlobalExceptionHandler`, Serilog, CORS, Swagger, configuration templates, and baseline integration tests.
- **Phase 1 (Completed)**: ASP.NET Core Identity (`ApplicationUser`, `ApplicationRole`), `workforce` schema `ApplicationDbContext` with lowercase `snake_case` naming, `InitialCreate` EF Core migration applied to Supabase (`workforcehub-dev`), short-lived JWTs + SHA-256 hashed refresh token rotation/reuse detection, account lockout, fixed-window rate limiting, auth & admin user-provisioning endpoints, upgraded Construction & Workforce React UI, and unit + integration test suites.
- **Phases 2–8**: Company/Workforce -> Projects/Milestones -> Tasks/Approvals -> Attendance/Leave -> SignalR/Private Storage -> Reporting -> Hardening/Client Portal/Expenses.
