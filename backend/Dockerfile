FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy project files first for Docker layer caching
COPY WorkForceHub.Domain/WorkForceHub.Domain.csproj WorkForceHub.Domain/
COPY WorkForceHub.Application/WorkForceHub.Application.csproj WorkForceHub.Application/
COPY WorkForceHub.Infrastructure/WorkForceHub.Infrastructure.csproj WorkForceHub.Infrastructure/
COPY WorkForceHub.API/WorkForceHub.API.csproj WorkForceHub.API/

RUN dotnet restore WorkForceHub.API/WorkForceHub.API.csproj

# Copy source and publish release build
COPY WorkForceHub.Domain/ WorkForceHub.Domain/
COPY WorkForceHub.Application/ WorkForceHub.Application/
COPY WorkForceHub.Infrastructure/ WorkForceHub.Infrastructure/
COPY WorkForceHub.API/ WorkForceHub.API/

WORKDIR /src/WorkForceHub.API
RUN dotnet publish WorkForceHub.API.csproj -c Release -o /app/publish --no-restore /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish .

ENV ASPNETCORE_ENVIRONMENT=Production
ENV PORT=8080
EXPOSE 8080

USER $APP_UID
ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://+:${PORT:-8080} exec dotnet WorkForceHub.API.dll"]
