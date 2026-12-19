import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  Check,
  ClipboardCheck,
  FolderKanban,
  KanbanSquare,
  Menu,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { APP_ROLES, ROLE_META, type AppRole } from '../../types/auth';
import { useAuth } from '../auth/useAuth';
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
      'Add employees, assign departments, organize crews, and structure reporting hierarchies in minutes.',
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
      'Move deliverables from Pending through In Progress, Review, and Completed with full accountability.',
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
  { label: 'Workforce Attendance', pct: 94, color: 'bg-[#0F2540]' },
  { label: 'On-Time Milestones', pct: 78, color: 'bg-sky-600' },
  { label: 'Safety Compliance', pct: 98, color: 'bg-emerald-600' },
];

const SUBSCRIPTION_PLANS = [
  {
    name: 'Starter',
    tagline: 'For growing contractors & site teams',
    price: '$29',
    period: '/month',
    highlighted: false,
    ctaLabel: 'Start with Starter',
    ctaTo: '/register?role=CompanyAdmin',
    features: [
      'Up to 25 active workforce members',
      'Company Admin & Worker role access',
      'Departments, teams & worker directory',
      'Project tracking & milestone checklists',
      'Standard email support',
    ],
  },
  {
    name: 'Professional',
    tagline: 'Full operational suite for multi-site firms',
    price: '$79',
    period: '/month',
    highlighted: true,
    badge: 'Most Popular',
    ctaLabel: 'Start Professional Trial',
    ctaTo: '/register?role=CompanyAdmin',
    features: [
      'Unlimited teams & department structures',
      'All 5 role-based dashboards & Client Portal',
      '4-level hierarchy (Admin → PM → Supervisor → Crew)',
      'Kanban task workflows & executive reporting',
      'Attendance, leave approvals & priority support',
    ],
  },
  {
    name: 'Enterprise',
    tagline: 'Tailored governance for large organizations',
    price: 'Custom',
    period: '',
    highlighted: false,
    ctaLabel: 'Contact Sales',
    ctaTo: '/register?role=CompanyAdmin',
    features: [
      'Dedicated workspace & custom seat limits',
      'Advanced audit trails & compliance controls',
      'Custom onboarding & data migration support',
      'Role governance & multi-entity oversight',
      '99.9% uptime SLA & account manager',
    ],
  },
] as const;

export function LandingPage() {
  const { isAuthenticated, isBootstrapping, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!isBootstrapping && isAuthenticated && user) {
    return <Navigate to={getDashboardRouteForRole(user.roles[0])} replace />;
  }

  return (
    <div id="top" className="min-h-screen bg-[#F6F8FB] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0]/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5">
          <Link to="/" aria-label="WorkAxis Home" className="transition-opacity hover:opacity-90">
            <BrandLogo showTagline />
          </Link>

          <nav className="hidden items-center gap-8 text-[13px] font-medium text-[#475569] md:flex">
            <a href="#top" className="font-semibold text-[#0F2540]">
              Home
            </a>
            <a href="#features" className="transition-colors hover:text-[#0F2540]">
              Platform
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-[#0F2540]">
              How It Works
            </a>
            <a href="#roles" className="transition-colors hover:text-[#0F2540]">
              Roles
            </a>
            <a href="#plans" className="transition-colors hover:text-[#0F2540]">
              Pricing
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
            className="rounded-lg border border-[#E2E8F0] p-2 text-[#475569] hover:bg-[#F6F8FB] md:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="space-y-3 border-t border-[#EEF2F6] bg-white px-6 py-4 md:hidden">
            <div className="flex flex-col gap-2.5 text-sm font-medium text-[#475569]">
              <a href="#features" onClick={() => setMobileMenuOpen(false)}>
                Platform
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>
                How It Works
              </a>
              <a href="#roles" onClick={() => setMobileMenuOpen(false)}>
                Roles
              </a>
              <a href="#plans" onClick={() => setMobileMenuOpen(false)}>
                Pricing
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
        <section className="relative overflow-hidden border-b border-[#E2E8F0]/80 bg-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(#E2E8F0_1px,transparent_1px)] [background-size:24px_24px] opacity-55"
          />
          <div className="relative mx-auto max-w-7xl px-6 pt-14 pb-16 text-center sm:pt-20 sm:pb-20">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#0D9488]/25 bg-[#F0FDFA] px-3.5 py-1 text-[11px] font-semibold tracking-[0.02em] text-[#0F766E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
              Enterprise Workforce &amp; Project Cloud
            </div>

            <h1 className="mx-auto mt-5 max-w-3xl text-3xl font-extrabold tracking-[-0.03em] text-[#0F2540] sm:text-[52px] sm:leading-[1.1]">
              Manage Your Workforce Smarter, Faster &amp; Better
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-[#475569] sm:text-base">
              Unify project milestones, team hierarchies, site tasks, attendance, and client
              reporting inside one role-based enterprise SaaS platform built for modern operations.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to="/register">
                <Button variant="primary">
                  Start Free Workspace
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#plans">
                <Button variant="secondary">View Subscription Plans</Button>
              </a>
            </div>

            <div
              id="features"
              className="mx-auto mt-14 max-w-5xl overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F6F8FB] text-left shadow-[0_20px_50px_-20px_rgba(15,37,64,0.18)]"
            >
              <div className="grid lg:grid-cols-12">
                <div className="hidden flex-col justify-between bg-[#0F2540] p-5 text-white lg:col-span-3 lg:flex">
                  <div>
                    <div className="pb-5">
                      <BrandLogo variant="dark" size="sm" />
                    </div>
                    <div className="space-y-1 text-xs font-medium">
                      <div className="rounded-lg bg-[#0D9488] px-3 py-2 font-semibold text-white shadow-xs">
                        Dashboard
                      </div>
                      <div className="rounded-lg px-3 py-2 text-slate-300">Projects</div>
                      <div className="rounded-lg px-3 py-2 text-slate-300">Tasks Kanban</div>
                      <div className="rounded-lg px-3 py-2 text-slate-300">Workforce</div>
                      <div className="rounded-lg px-3 py-2 text-slate-300">Teams</div>
                      <div className="rounded-lg px-3 py-2 text-slate-300">Attendance</div>
                      <div className="rounded-lg px-3 py-2 text-slate-300">Reports</div>
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2.5">
                    <div className="text-[11px] font-semibold text-white">
                      Apex Civil &amp; Structural Ltd.
                    </div>
                    <div className="mt-0.5 text-[10px] font-medium text-[#2DD4BF]">
                      Professional Plan · Active
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-7 lg:col-span-9">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
                    <div>
                      <div className="font-[var(--font-display)] text-[15px] font-bold text-[#0F172A]">
                        Operations Control Center
                      </div>
                      <div className="text-xs text-[#64748B]">
                        Live overview of company projects, workforce status, and deliverables.
                      </div>
                    </div>
                    <Badge variant="teal" dot>
                      Active Workspace
                    </Badge>
                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,37,64,0.03)]">
                      <div className="text-xs font-semibold text-[#64748B]">
                        Overall On-Site Rate
                      </div>
                      <div className="tabular-nums mt-2 font-[var(--font-display)] text-2xl font-bold text-[#0F172A]">
                        94.2%
                      </div>
                      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div className="h-full w-[94%] rounded-full bg-[#0D9488]" />
                      </div>
                      <p className="mt-2 text-[11px] text-[#64748B]">Active site participation</p>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,37,64,0.03)]">
                      <div className="text-xs font-semibold text-[#64748B]">
                        Workforce Allocation
                      </div>
                      <div className="tabular-nums mt-2 font-[var(--font-display)] text-2xl font-bold text-[#0F172A]">
                        148 Staff
                      </div>
                      <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div className="w-[62%] bg-[#0D9488]" />
                        <div className="w-[26%] bg-[#0F2540]" />
                        <div className="w-[12%] bg-amber-400" />
                      </div>
                      <p className="mt-2 text-[11px] text-[#64748B]">
                        62% On Site · 26% Assigned · 12% Ready
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,37,64,0.03)]">
                      <div className="text-xs font-semibold text-[#64748B]">
                        Performance Metrics
                      </div>
                      <div className="mt-2.5 space-y-2.5">
                        {PREVIEW_BARS.slice(0, 3).map((bar) => (
                          <div key={bar.label}>
                            <div className="flex justify-between text-[11px]">
                              <span className="text-[#475569]">{bar.label}</span>
                              <span className="tabular-nums font-semibold text-[#0F172A]">
                                {bar.pct}%
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F1F5F9]">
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

        <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-16">
          <div className="text-center">
            <span className="inline-flex rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1 text-[11px] font-semibold tracking-[0.02em] text-[#475569]">
              How It Works
            </span>
            <h2 className="mt-3.5 text-2xl font-bold tracking-[-0.025em] text-[#0F2540] sm:text-3xl">
              How We Simplify Workforce Management
            </h2>
            <p className="mx-auto mt-2.5 max-w-xl text-sm text-[#475569]">
              Coordinate company teams, deadlines, and project visibility with structured workflows.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.title}
                  className="p-6 transition-all duration-150 hover:border-[#0D9488]/30 hover:shadow-[0_8px_24px_-12px_rgba(15,37,64,0.12)]"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#0D9488]/20 bg-[#F0FDFA] text-[#0D9488]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-[15px] font-bold text-[#0F172A]">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
                    {item.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>

        <section id="roles" className="border-t border-[#E2E8F0]/80 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-16">
            <div className="text-center">
              <span className="inline-flex rounded-full border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-1 text-[11px] font-semibold tracking-[0.02em] text-[#475569]">
                Dedicated Role Dashboards
              </span>
              <h2 className="mt-3.5 text-2xl font-bold tracking-[-0.025em] text-[#0F2540] sm:text-3xl">
                Every User Gets a Role-Specific Workspace
              </h2>
              <p className="mx-auto mt-2.5 max-w-2xl text-sm text-[#475569]">
                Register or sign in with your company role to view only the projects, workforce
                data, and controls tailored to your responsibilities.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {APP_ROLES.map((role) => {
                const Icon = ROLE_ICON[role];
                const meta = ROLE_META[role];
                return (
                  <Card
                    key={role}
                    className="group flex flex-col justify-between p-5 transition-all duration-150 hover:border-[#0D9488]/35 hover:shadow-[0_8px_24px_-12px_rgba(15,37,64,0.12)]"
                  >
                    <div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2540] text-white transition-colors group-hover:bg-[#0D9488]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="mt-3.5 text-[14px] font-bold text-[#0F172A]">{meta.label}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{meta.scope}</p>
                    </div>
                    <Link
                      to={`/register?role=${role}`}
                      className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] transition-colors hover:text-[#0F766E]"
                    >
                      Get started
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        <section id="plans" className="border-t border-[#E2E8F0]/80 bg-[#F6F8FB]">
          <div className="mx-auto max-w-7xl px-6 py-16">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0D9488]/25 bg-[#F0FDFA] px-3.5 py-1 text-[11px] font-semibold tracking-[0.02em] text-[#0F766E]">
                <Sparkles className="h-3 w-3" />
                Subscription Plans
              </span>
              <h2 className="mt-3.5 text-2xl font-bold tracking-[-0.025em] text-[#0F2540] sm:text-3xl">
                Simple, Transparent Pricing for Every Team
              </h2>
              <p className="mx-auto mt-2.5 max-w-2xl text-sm text-[#475569]">
                Scale seamlessly from a single project site to multi-department enterprise
                operations. Upgrade or change plans anytime.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3 lg:items-stretch">
              {SUBSCRIPTION_PLANS.map((plan) => (
                <div
                  key={plan.name}
                  className={`relative flex flex-col justify-between rounded-2xl border p-7 transition-all duration-150 ${
                    plan.highlighted
                      ? 'border-[#0F2540] bg-[#0F2540] text-white shadow-[0_24px_48px_-20px_rgba(15,37,64,0.45)]'
                      : 'border-[#E2E8F0] bg-white text-[#0F172A] shadow-[0_1px_3px_rgba(15,37,64,0.04)] hover:border-[#CBD5E1]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`font-[var(--font-display)] text-lg font-bold ${
                          plan.highlighted ? 'text-white' : 'text-[#0F2540]'
                        }`}
                      >
                        {plan.name}
                      </h3>
                      {'badge' in plan && plan.badge && (
                        <span className="rounded-full bg-[#0D9488] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-1.5 text-xs ${
                        plan.highlighted ? 'text-slate-300' : 'text-[#64748B]'
                      }`}
                    >
                      {plan.tagline}
                    </p>

                    <div className="mt-6 flex items-baseline gap-1">
                      <span
                        className={`tabular-nums font-[var(--font-display)] text-4xl font-extrabold tracking-[-0.03em] ${
                          plan.highlighted ? 'text-white' : 'text-[#0F2540]'
                        }`}
                      >
                        {plan.price}
                      </span>
                      {plan.period && (
                        <span
                          className={`text-xs font-medium ${
                            plan.highlighted ? 'text-slate-300' : 'text-[#64748B]'
                          }`}
                        >
                          {plan.period}
                        </span>
                      )}
                    </div>

                    <ul
                      className={`mt-6 space-y-3 border-t pt-6 text-[13px] ${
                        plan.highlighted
                          ? 'border-white/10 text-slate-200'
                          : 'border-[#EEF2F6] text-[#475569]'
                      }`}
                    >
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <Check
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              plan.highlighted ? 'text-[#2DD4BF]' : 'text-[#0D9488]'
                            }`}
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link to={plan.ctaTo} className="mt-8 block">
                    <Button
                      variant={plan.highlighted ? 'primary' : 'secondary'}
                      className="w-full"
                    >
                      {plan.ctaLabel}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#0F2540] text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 py-14 text-center lg:flex-row lg:text-left">
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.02em]">
                Ready to elevate your company workforce &amp; projects?
              </h2>
              <p className="mt-1.5 text-sm text-slate-300">
                Launch your role-based WorkAxis workspace today or sign in to continue operations.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/login">
                <Button variant="secondary">Sign In</Button>
              </Link>
              <Link to="/register">
                <Button variant="primary">
                  <ClipboardCheck className="h-4 w-4" />
                  Create Account
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-[#64748B]">
          <div className="flex flex-wrap items-center gap-3">
            <BrandLogo size="sm" />
            <span className="hidden text-[#CBD5E1] sm:inline">|</span>
            <span>&copy; 2026 WorkAxis &mdash; Workforce &amp; Project Cloud</span>
          </div>
          <div className="flex items-center gap-5 font-medium">
            <a href="#plans" className="hover:text-[#0F2540]">
              Pricing
            </a>
            <Link to="/login" className="hover:text-[#0F2540]">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-[#0F2540]">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
