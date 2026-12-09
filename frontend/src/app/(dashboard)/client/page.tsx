"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { useTranslation } from "@/lib/i18n";
import { apiGet } from "@/lib/api";
import { greetingName } from "@/lib/job-requirements";
import { DashboardActions } from "@/components/dashboard/dashboard-actions";
import { formatCurrency, formatDate, formatStatus } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Briefcase,
  ListChecks,
  ClipboardCheck,
  DollarSign,
  Plus,
  ArrowRight,
  Loader2,
  AlertCircle,
} from "lucide-react";

interface DashboardStats {
  my_jobs: number;
  active_tasks: number;
  pending_reviews: number;
  total_spent: number;
}

interface RecentJob {
  id: string;
  title: string;
  status: string;
  budget_min: number;
  budget_max: number;
  currency: string;
  created_at: string;
  tasks_count: number;
}

const statusBadgeVariant = (status: string) => {
  const map: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
    draft: "secondary",
    pending: "warning",
    active: "default",
    in_progress: "default",
    completed: "success",
    cancelled: "destructive",
    client_review: "warning",
  };
  return map[status] ?? "outline";
};

export default function ClientDashboardPage() {
  const { user } = useAuth();
  const { t, locale } = useTranslation();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentJobs, setRecentJobs] = useState<RecentJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        setLoading(true);
        setError(null);
        const [statsData, jobsData] = await Promise.all([
          apiGet<DashboardStats>("/v1/client/dashboard/stats"),
          apiGet<{ jobs?: RecentJob[]; items?: RecentJob[] }>("/v1/jobs?limit=5"),
        ]);
        setStats(statsData);
        setRecentJobs(jobsData.jobs ?? jobsData.items ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("client.loadFailed"));
      } finally {
        setLoading(false);
      }
    }
    fetchDashboard();
  }, [t]);

  const kpiCards = [
    { label: t("client.kpi.myJobs"), value: stats?.my_jobs ?? 0, icon: Briefcase, color: "text-info" },
    { label: t("client.kpi.activeTasks"), value: stats?.active_tasks ?? 0, icon: ListChecks, color: "text-signal-400" },
    { label: t("client.kpi.pendingReviews"), value: stats?.pending_reviews ?? 0, icon: ClipboardCheck, color: "text-warning" },
    {
      label: t("client.kpi.totalSpent"),
      value: formatCurrency(stats?.total_spent ?? 0, "EUR", locale),
      icon: DollarSign,
      color: "text-success",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {/* The whole name as entered: a long one wraps (two lines at most) instead of being cut to a first word. */}
          <h1
            className="font-display text-2xl font-medium text-ink-50 sm:text-3xl line-clamp-2 [overflow-wrap:anywhere]"
            title={greetingName(user?.full_name) ?? undefined}
          >
            {t("client.welcome", {
              name: greetingName(user?.full_name) ?? t("client.welcomeFallbackName"),
            })}
          </h1>
          <p className="text-muted-foreground mt-1">
            {t("client.overview")}
          </p>
        </div>
        <Link href="/client/jobs/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            {t("client.createJob")}
          </Button>
        </Link>
      </div>

      <DashboardActions role="client" />

      {loading ? (
        <div className="flex min-h-48 items-center justify-center" role="status">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-label={t("dashboard.loadingApp")} />
        </div>
      ) : error ? (
        <div className="flex min-h-48 flex-col items-center justify-center gap-4" role="alert">
          <AlertCircle className="h-8 w-8 text-destructive" aria-hidden="true" />
          <p className="text-muted-foreground">{error}</p>
          <Button onClick={() => window.location.reload()} variant="outline">{t("client.tryAgain")}</Button>
        </div>
      ) : <>
      {/* KPI Cards */}
      <div data-testid="client-original-metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((kpi) => (
          <Card key={kpi.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription className="eyebrow">{kpi.label}</CardDescription>
              <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
            </CardHeader>
            <CardContent>
              <div className="font-display text-3xl font-medium text-ink-50">{kpi.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Jobs */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg">{t("client.recent.title")}</CardTitle>
            <CardDescription>{t("client.recent.subtitle")}</CardDescription>
          </div>
          <Link href="/client/jobs">
            <Button variant="ghost" size="sm">
              {t("client.recent.viewAll")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {recentJobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Briefcase className="h-12 w-12 text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground mb-2">{t("client.recent.emptyTitle")}</p>
              <p className="text-sm text-muted-foreground mb-4">
                {t("client.recent.emptyBody")}
              </p>
              <Link href="/client/jobs/new">
                <Button variant="outline" size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  {t("client.recent.emptyCta")}
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {recentJobs.map((job) => (
                <Link
                  key={job.id}
                  href={`/client/jobs/${job.id}`}
                  className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:border-signal-500/30 hover:bg-ink-800/60"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      <p className="font-medium truncate text-ink-100">{job.title}</p>
                      <Badge variant={statusBadgeVariant(job.status)}>
                        {formatStatus(job.status, locale)}
                      </Badge>
                    </div>
                    <div className="mt-1 flex items-center gap-4 font-mono text-xs text-muted-foreground">
                      <span>
                        {formatCurrency(job.budget_min, job.currency, locale)} - {formatCurrency(job.budget_max, job.currency, locale)}
                      </span>
                      <span>{t("client.recent.taskCount", { count: job.tasks_count })}</span>
                      <span>{formatDate(job.created_at, locale)}</span>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-4" />
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      </>}
    </div>
  );
}
