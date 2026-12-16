import { useQuery } from '@tanstack/react-query';
import { Activity, Database, RefreshCw, ShieldCheck } from 'lucide-react';
import { apiClient } from './lib/apiClient';
import type { HealthStatus } from './types/health';

async function fetchApiHealth(): Promise<HealthStatus> {
  const { data } = await apiClient.get<HealthStatus>('/health');
  return data;
}

export function App() {
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['system-health'],
    queryFn: fetchApiHealth,
  });

  const isConnected = data?.database === 'connected';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-14">
        <header className="flex flex-col gap-3 border-b border-slate-800 pb-6">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Phase 0 Foundation
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            WorkForceHub
          </h1>
          <p className="max-w-2xl text-sm text-slate-400">
            Construction &amp; Workforce Management Platform. Browser requests are routed
            exclusively through the ASP.NET Core API; PostgreSQL and authentication remain
            server-side.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-sky-400">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-medium text-white">Backend API Status</h2>
                <p className="text-xs text-slate-400">
                  Live probe against <code className="text-slate-300">GET /api/health</code>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="text-xs font-medium text-slate-400">API Service</div>
              {isLoading ? (
                <div className="mt-2 text-sm text-slate-300">Checking backend...</div>
              ) : isError ? (
                <div className="mt-2 text-sm font-medium text-rose-400">
                  API unreachable — start WorkForceHub.API on localhost:5111
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-2 text-sm font-medium text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  {data?.status.toUpperCase()}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Database className="h-3.5 w-3.5" />
                Supabase PostgreSQL
              </div>
              {isLoading ? (
                <div className="mt-2 text-sm text-slate-300">Checking database...</div>
              ) : isError ? (
                <div className="mt-2 text-sm text-slate-500">Waiting for API</div>
              ) : (
                <div
                  className={`mt-2 text-sm font-medium ${
                    isConnected ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {data?.database}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default App;
