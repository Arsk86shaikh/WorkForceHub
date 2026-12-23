# Stage 1: Build React + Vite frontend
FROM node:22-alpine AS frontend-build
WORKDIR /frontend
COPY frontend/workforcehub-client/package.json frontend/workforcehub-client/package-lock.json ./
RUN npm ci
COPY frontend/workforcehub-client/ ./
# Empty VITE_API_BASE_URL makes apiClient use same-origin `/api` on Fly.io (zero CORS issues)
ENV VITE_API_BASE_URL=""
RUN npm run build

# Stage 2: Build ASP.NET Core backend (.NET 10)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend-build
WORKDIR /src

COPY backend/WorkForceHub.Domain/WorkForceHub.Domain.csproj WorkForceHub.Domain/
COPY backend/WorkForceHub.Application/WorkForceHub.Application.csproj WorkForceHub.Application/
COPY backend/WorkForceHub.Infrastructure/WorkForceHub.Infrastructure.csproj WorkForceHub.Infrastructure/
COPY backend/WorkForceHub.API/WorkForceHub.API.csproj WorkForceHub.API/

RUN dotnet restore WorkForceHub.API/WorkForceHub.API.csproj

COPY backend/WorkForceHub.Domain/ WorkForceHub.Domain/
COPY backend/WorkForceHub.Application/ WorkForceHub.Application/
COPY backend/WorkForceHub.Infrastructure/ WorkForceHub.Infrastructure/
COPY backend/WorkForceHub.API/ WorkForceHub.API/

WORKDIR /src/WorkForceHub.API
RUN dotnet publish WorkForceHub.API.csproj -c Release -o /app/publish --no-restore /p:UseAppHost=false

# Stage 3: Unified runtime (ASP.NET Core API + React SPA from wwwroot)
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

COPY --from=backend-build /app/publish .
COPY --from=frontend-build /frontend/dist ./wwwroot

ENV ASPNETCORE_ENVIRONMENT=Production
ENV PORT=8080
EXPOSE 8080

USER $APP_UID
ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://+:${PORT:-8080} exec dotnet WorkForceHub.API.dll"]
