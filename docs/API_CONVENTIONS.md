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

## Planned Phase 1 Strong Auth Endpoints
- `POST /api/v1/auth/login` — Authenticate credentials, enforce lockout/active status, issue short-lived JWT + hashed refresh token.
- `POST /api/v1/auth/refresh` — Validate hashed refresh token, rotate token pair, detect reuse, and issue new JWT + refresh token.
- `POST /api/v1/auth/logout` — Revoke active refresh token(s).
- `GET /api/v1/auth/me` — Return authenticated user profile and roles (`401` if unauthenticated/expired/inactive).
- `POST /api/v1/auth/register` (Admin-only) / password management endpoints (`change-password`, `reset-password`, activation/deactivation).
