import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  HardHat,
  KanbanSquare,
  Menu,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../auth/useAuth';
import { APP_ROLES, ROLE_META, type AppRole } from '../../types/auth';
import { getDashboardRouteForRole } from './roleRouting';

const ROLE_ICON: Record<AppRole, typeof ShieldCheck> = {
  CompanyAdmin: ShieldCheck,
  ProjectManager: FolderKanban,
  Supervisor: Users,
  Worker: Wrench,
  Client: Building2,
};

const HOW_IT_WORKS = [
  {
    icon: Users,
    title: 'Connect Your Teams',
    description:
      'Add employees, assign departments, organize crews, and set role permissions in minutes.',
  },
  {
    icon: FolderKanban,
    title: 'Track Projects & Milestones',
    description:
      'Monitor active packages, budgets, progress percentages, and milestone deadlines in real time.',
  },
  {
    icon: KanbanSquare,
    title: 'Coordinate Site Tasks',
    description:
      'Move tasks from Pending through In Progress, Review, and Completed with full accountability.',
  },
  {
    icon: CalendarCheck2,
    title: 'Simplify Attendance & Leave',
    description:
      'Log shift check-ins, approve time-off requests, and keep site schedules balanced effortlessly.',
  },
];

const PREVIEW_BARS = [
  { label: 'Site Completion Rate', pct: 86, color: 'bg-[#0D9488]' },
  { label: 'Workforce Attendance', pct: 94, color: 'bg-[#142D4E]' },
  { label: 'On-Time Milestones', pct: 78, color: 'bg-sky-600' },
  { label: 'Safety Compliance', pct: 98, color: 'bg-emerald-600' },
];

export function LandingPage() {
  const { isAuthenticated, isBootstrapping, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!isBootstrapping && isAuthenticated && user) {
    return <Navigate to={getDashboardRouteForRole(user.roles[0])} replace />;
  }

  return (
    <div id="top" className="min-h-screen bg-[#F8FAFC] text-[#172B4D]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#142D4E] text-white">
              <HardHat className="h-5 w-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-[#172B4D]">
              WorkForceHub
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#64748B] md:flex">
            <a href="#top" className="text-[#172B4D]">
              Home
            </a>
            <a href="#features" className="hover:text-[#172B4D]">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#172B4D]">
              How It Works
            </a>
            <a href="#roles" className="hover:text-[#172B4D]">
              Role Dashboards
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <Link to="/login">
              <Button variant="secondary" size="sm">
                Sign In
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="primary" size="sm">
                Get Started
              </Button>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="rounded-lg border border-[#E2E8F0] p-2 text-[#64748B] md:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="space-y-3 border-t border-[#E2E8F0] bg-white px-6 py-4 md:hidden">
            <div className="flex flex-col gap-2 text-sm font-medium text-[#64748B]">
              <a href="#features" onClick={() => setMobileMenuOpen(false)}>
                Features
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>
                How It Works
              </a>
              <a href="#roles" onClick={() => setMobileMenuOpen(false)}>
                Role Dashboards
              </a>
            </div>
            <div className="flex gap-2 pt-2">
              <Link to="/login" className="flex-1">
                <Button variant="secondary" size="sm" className="w-full">
                  Sign In
                </Button>
              </Link>
              <Link to="/register" className="flex-1">
                <Button variant="primary" size="sm" className="w-full">
                  Get Started
                </Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        <section className="border-b border-[#E2E8F0] bg-white">
          <div className="mx-auto max-w-7xl px-6 pt-12 pb-14 text-center sm:pt-16 sm:pb-16">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-1 text-xs font-medium text-[#64748B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
              Workforce Insights &amp; Site Operations Simplified
            </div>

            <h1 className="mx-auto mt-5 max-w-3xl text-3xl font-bold tracking-tight text-[#172B4D] sm:text-5xl sm:leading-tight">
              Manage Your Workforce Smarter, Faster &amp; Better
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#64748B] sm:text-base">
              Track project milestones, crew assignments, attendance, tasks, and company
              performance from one role-based management dashboard.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link to="/register">
                <Button variant="primary">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary">Sign In to Workspace</Button>
              </Link>
            </div>

            <div
              id="features"
              className="mx-auto mt-12 max-w-5xl overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-left shadow-md"
            >
              <div className="grid lg:grid-cols-12">
                <div className="hidden flex-col justify-between bg-[#142D4E] p-4 text-white lg:col-span-3 lg:flex">
                  <div>
                    <div className="flex items-center gap-2 pb-4">
                      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0D9488]">
                        <HardHat className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-sm font-semibold">WorkForceHub</span>
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="rounded-md bg-[#0D9488] px-3 py-2 font-medium text-white">
                        Dashboard
                      </div>
                      <div className="rounded-md px-3 py-2 text-slate-300">Projects</div>
                      <div className="rounded-md px-3 py-2 text-slate-300">Tasks Kanban</div>
                      <div className="rounded-md px-3 py-2 text-slate-300">Workforce</div>
                      <div className="rounded-md px-3 py-2 text-slate-300">Teams</div>
                      <div className="rounded-md px-3 py-2 text-slate-300">Attendance</div>
                      <div className="rounded-md px-3 py-2 text-slate-300">Reports</div>
                    </div>
                  </div>
                  <div className="rounded-md bg-white/10 px-3 py-2 text-[11px] text-slate-200">
                    Apex Civil &amp; Structural Ltd.
                  </div>
                </div>

                <div className="p-5 sm:p-6 lg:col-span-9">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
                    <div>
                      <div className="text-sm font-semibold text-[#172B4D]">
                        Welcome back, Operations Team
                      </div>
                      <div className="text-xs text-[#64748B]">
                        Live overview of company projects, workforce status, and deliverables.
                      </div>
                    </div>
                    <Badge variant="teal" dot>
                      Active Workspace
                    </Badge>
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
                      <div className="text-xs font-medium text-[#64748B]">Overall On-Site Rate</div>
                      <div className="tabular-nums mt-2 text-2xl font-bold text-[#172B4D]">
                        94.2%
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                        <div className="h-full w-[94%] rounded-full bg-[#0D9488]" />
                      </div>
                      <p className="mt-2 text-[11px] text-[#64748B]">Active site participation</p>
                    </div>

                    <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
                      <div className="text-xs font-medium text-[#64748B]">Workforce Allocation</div>
                      <div className="tabular-nums mt-2 text-2xl font-bold text-[#172B4D]">
                        148 Staff
                      </div>
                      <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-[#F8FAFC]">
                        <div className="w-[62%] bg-[#0D9488]" />
                        <div className="w-[26%] bg-[#142D4E]" />
                        <div className="w-[12%] bg-amber-400" />
                      </div>
                      <p className="mt-2 text-[11px] text-[#64748B]">
                        62% On Site · 26% Assigned · 12% Ready
                      </p>
                    </div>

                    <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
                      <div className="text-xs font-medium text-[#64748B]">Performance Metrics</div>
                      <div className="mt-2 space-y-2">
                        {PREVIEW_BARS.slice(0, 3).map((bar) => (
                          <div key={bar.label}>
                            <div className="flex justify-between text-[11px]">
                              <span className="text-[#64748B]">{bar.label}</span>
                              <span className="tabular-nums font-semibold text-[#172B4D]">
                                {bar.pct}%
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F8FAFC]">
                              <div
                                className={`h-full rounded-full ${bar.color}`}
                                style={{ width: `${bar.pct}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-14">
          <div className="text-center">
            <span className="inline-flex rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#64748B]">
              How It Works
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#172B4D] sm:text-3xl">
              How We Simplify Workforce Management
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-[#64748B]">
              Coordinate company teams, deadlines, and project visibility with structured workflows.
            </p>
          </div>

          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="p-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#0D9488]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-[#172B4D]">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                    {item.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>

        <section id="roles" className="border-t border-[#E2E8F0] bg-white">
          <div className="mx-auto max-w-7xl px-6 py-14">
            <div className="text-center">
              <span className="inline-flex rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#64748B]">
                Dedicated Role Dashboards
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#172B4D] sm:text-3xl">
                Every User Gets a Role-Specific Workspace
              </h2>
              <p className="mx-auto mt-2 max-w-2xl text-sm text-[#64748B]">
                Register or sign in with your company role to view only the projects, workforce
                data, and controls tailored to your responsibilities.
              </p>
            </div>

            <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {APP_ROLES.map((role) => {
                const Icon = ROLE_ICON[role];
                const meta = ROLE_META[role];
                return (
                  <Card key={role} className="flex flex-col justify-between p-5">
                    <div>
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#142D4E] text-white">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="mt-3 text-sm font-semibold text-[#172B4D]">{meta.label}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{meta.scope}</p>
                    </div>
                    <Link
                      to={`/register?role=${role}`}
                      className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:text-[#0F766E]"
                    >
                      Register as {meta.label}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        <section className="border-t border-[#E2E8F0] bg-[#142D4E] text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 py-12 text-center lg:flex-row lg:text-left">
            <div>
              <h2 className="text-xl font-semibold">
                Ready to manage your company workforce and sites?
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                Create an account for your role or sign in to open your management dashboard.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/login">
                <Button variant="secondary">Sign In</Button>
              </Link>
              <Link to="/register">
                <Button variant="primary">
                  <ClipboardCheck className="h-4 w-4" />
                  Register Account
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-[#64748B]">
          <div className="flex items-center gap-2 font-medium text-[#172B4D]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488]" />
            WorkForceHub — Construction &amp; Workforce Management
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-[#172B4D]">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-[#172B4D]">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
