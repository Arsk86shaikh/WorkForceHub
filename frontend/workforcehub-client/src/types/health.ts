export interface HealthStatus {
  status: string;
  database: 'connected' | 'not_configured' | 'unreachable' | string;
  timestampUtc: string;
}
