# WorkForceHub

Construction & Workforce Management Platform built with React + TypeScript + Vite + Tailwind CSS v4 and ASP.NET Core Web API (.NET 10) backed by Supabase PostgreSQL via EF Core + Npgsql.

## Repository Layout

- `frontend/workforcehub-client` — React + TypeScript + Vite + Tailwind CSS v4 frontend
- `backend/WorkForceHub.sln` — .NET 10 Clean Architecture solution:
  - `WorkForceHub.Domain` — Pure domain entities, enums, rules, value objects
  - `WorkForceHub.Application` — Use cases, DTOs, validators, interfaces
  - `WorkForceHub.Infrastructure` — EF Core, Npgsql, Identity, repositories, storage adapters
  - `WorkForceHub.API` — Controllers, middleware, auth setup, Swagger/OpenAPI, SignalR hubs
  - `WorkForceHub.UnitTests` & `WorkForceHub.IntegrationTests` — xUnit test suites
- `docs/` — Architecture, database design, API conventions, and requirements

## Local Setup (Phase 0)

### 1. Configure Backend User Secrets (Supabase PostgreSQL + JWT)

Never commit real connection strings, database passwords, or JWT signing keys. Set them locally using `dotnet user-secrets`:

```bash
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=YOUR_SUPABASE_POOLER_HOST;Port=5432;Database=postgres;Username=YOUR_DATABASE_USER;Password=YOUR_DATABASE_PASSWORD;SSL Mode=Require;Trust Server Certificate=true" --project backend/WorkForceHub.API
dotnet user-secrets set "Jwt:SigningKey" "REPLACE_WITH_AT_LEAST_32_CHARS_RANDOM_SECRET" --project backend/WorkForceHub.API
```

See [appsettings.Development.example.json](backend/WorkForceHub.API/appsettings.Development.example.json) for placeholder keys.

### 2. Configure Frontend Environment

```bash
cp frontend/workforcehub-client/.env.example frontend/workforcehub-client/.env
```

Default `VITE_API_BASE_URL` points to `http://localhost:5111/api` (matching `backend/WorkForceHub.API/Properties/launchSettings.json`).

### 3. Run & Verify

```bash
# Backend API (from WorkForceHub/)
dotnet run --project backend/WorkForceHub.API

# Backend build & tests
dotnet build backend/WorkForceHub.sln
dotnet test backend/WorkForceHub.sln

# Frontend dev server & build
cd frontend/workforcehub-client
npm run dev
npm run build
```

Verify `GET http://localhost:5111/health` and `GET http://localhost:5111/health/ready` once your Supabase connection string is configured in `user-secrets`.
