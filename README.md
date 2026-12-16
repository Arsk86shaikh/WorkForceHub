# WorkForceHub

Construction & Workforce Management Platform scaffolded per Section 7 of `WorkForceHub_Project_Blueprint.pdf`.

## Stack

- **Frontend:** React + TypeScript + Vite + Tailwind CSS v4 (`frontend/workforcehub-client`)
- **Backend:** C# + ASP.NET Core Web API on .NET 10 (`backend/WorkForceHub.sln`)
  - `WorkForceHub.Domain`
  - `WorkForceHub.Application`
  - `WorkForceHub.Infrastructure`
  - `WorkForceHub.API`
  - `WorkForceHub.UnitTests`
  - `WorkForceHub.IntegrationTests`

## Local Build Commands

### Backend
```bash
dotnet build backend/WorkForceHub.sln
dotnet test backend/WorkForceHub.sln
```

### Frontend
```bash
cd frontend/workforcehub-client
npm run build
```

## Security Reminder

Never commit `.env` files, `appsettings.Development.json` with real secrets, JWT signing keys, database credentials, database dumps, or private uploaded documents.
