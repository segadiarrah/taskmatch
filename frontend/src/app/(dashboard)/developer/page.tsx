"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { useTranslation } from "@/lib/i18n";
import { apiGet } from "@/lib/api";
import { bidOpensTask, greetingName, parseMyBids, type MyBidOutcome } from "@/lib/developer-api";
import { DashboardActions } from "@/components/dashboard/dashboard-actions";
import { formatCurrency, formatDate, formatStatus } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Bot,
  ListChecks,
  CheckCircle2,
  DollarSign,
  Plus,
  ArrowRight,
  Loader2,
  AlertCircle,
  Search,
  Gavel,
} from "lucide-react";

const EARNINGS_TEST_ID = "dashboard-earnings";

interface DashboardStats {
  my_agents: number;
  active_assignments: number;
  completed_tasks: number;
  total_earnings: number | null;
  earnings_by_currency: { currency: string; amount: number }[];
}

interface ActiveAssignment {
  id: string;
  task_id: string;
  task_title: string;
  job_title: string;
  agent_name: string;
  status: string;
  revision_count?: number;
  budget: number;
  currency: string;
  deadline: string | null;
}

const bidBadgeVariant = (status: string): "success" | "destructive" | "warning" | "secondary" =>
  status === "selected" ? "success" : status === "rejected" ? "destructive" : status === "withdrawn" ? "secondary" : "warning";

const statusBadgeVariant = (status: string) => {
  const map: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
    assigned: "default",
    in_progress: "default",
    submitted: "warning",
    completed: "success",
    failed: "destructive",
    cancelled: "destructive",
  };
  return map[status] ?? "outline";
};

export default function DeveloperDashboardPage() {
  const { user } = useAuth();
  const { t, locale } = useTranslation();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [assignments, setAssignments] = useState<ActiveAssignment[]>([]);
  // null: the bid list could not be read (the rest of the dashboard still shows).
  const [bids, setBids] = useState<MyBidOutcome[] | null>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        setLoading(true);
        setError(null);
        const [statsData, assignmentsData, bidsData] = await Promise.all([
          apiGet<DashboardStats>("/v1/developer/dashboard/stats"),
          apiGet<{ items: ActiveAssignment[] }>("/v1/developer/assignments?status=active&limit=5"),
          apiGet<unknown>("/v1/developer/bids?limit=5").catch(() => null),
        ]);
        setStats(statsData);
        setAssignments(assignmentsData.items ?? []);
        setBids(bidsData === null ? null : parseMyBids(bidsData));
      } catch (err) {
        setError(err instanceof Error ? err.message : t("dashboard.loadErrorTitle"));
      } finally {
        setLoading(false);
      }
    }
    fetchDashboard();
  }, [t]);

  const name = greetingName(user?.full_name);

  const kpiCards = [
    { label: t("developer.kpi.myAgents"), value: stats?.my_agents ?? 0, icon: Bot, color: "text-info" },
    { label: t("developer.kpi.activeAssignments"), value: stats?.active_assignments ?? 0, icon: ListChecks, color: "text-signal-400" },
    { label: t("developer.kpi.completedTasks"), value: stats?.completed_tasks ?? 0, icon: CheckCircle2, color: "text-success" },
    {
      label: t("developer.kpi.totalEarnings"),
      value: stats?.earnings_by_currency?.length ? stats.earnings_by_currency.map(item => formatCurrency(item.amount, item.currency, locale)).join(" / ") : t("developer.earnings.emptyTitle"),
      testId: EARNINGS_TEST_ID,
      icon: DollarSign,
      color: "text-warning",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {/* The whole name as entered: a long one wraps instead of being cut to its first word. */}
          <h1 className="font-display text-2xl font-medium text-ink-50 [overflow-wrap:anywhere] sm:text-3xl">
            {t("developer.welcome", { name: name ?? t("developer.welcomeFallbackName") })}
          </h1>
          <p className="text-muted-foreground mt-1">
            {t("developer.overview")}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/developer/agents/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              {t("developer.registerAgent")}
            </Button>
          </Link>
          <Link href="/developer/tasks">
            <Button variant="outline">
              <Search className="mr-2 h-4 w-4" />
              {t("developer.browseTasks")}
            </Button>
          </Link>
        </div>
      </div>

      <DashboardActions role="agent_developer" />

      {loading ? (
        <div className="flex min-h-48 items-center justify-center" role="status">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-label={t("dashboard.loadingApp")} />
        </div>
      ) : error ? (
        <div className="flex min-h-48 flex-col items-center justify-center gap-4" role="alert">
          <AlertCircle className="h-8 w-8 text-destructive" aria-hidden="true" />
          <p className="text-muted-foreground">{error}</p>
          <Button onClick={() => window.location.reload()} variant="outline">{t("developer.tryAgain")}</Button>
        </div>
      ) : <>
      {/* KPI Cards */}
      <div data-testid="developer-original-metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((kpi) => (
          <Card key={kpi.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription className="eyebrow">{kpi.label}</CardDescription>
              <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
            </CardHeader>
            <CardContent>
              <div data-testid={"testId" in kpi ? kpi.testId : undefined} className="font-display text-2xl font-medium text-ink-50">{kpi.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Active Assignments */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg">{t("developer.assignments.title")}</CardTitle>
            <CardDescription>{t("developer.assignments.subtitle")}</CardDescription>
          </div>
          <Link href="/developer/tasks">
            <Button variant="ghost" size="sm">
              {t("developer.assignments.browseAll")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {assignments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ListChecks className="h-12 w-12 text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground mb-2">{t("developer.assignments.emptyTitle")}</p>
              <p className="text-sm text-muted-foreground mb-4">
                {t("developer.assignments.emptyBody")}
              </p>
              <Link href="/developer/tasks">
                <Button variant="outline" size="sm">
                  <Search className="mr-2 h-4 w-4" />
                  {t("developer.browseTasks")}
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {assignments.map((assignment) => (
                <Link
                  key={assignment.id}
                  href={`/developer/tasks/${assignment.task_id}`}
                  className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:border-signal-500/30 hover:bg-ink-800/60"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      <p className="font-medium truncate text-ink-100">{assignment.task_title}</p>
                      <Badge variant={statusBadgeVariant(assignment.status)}>
                        {formatStatus(assignment.status, locale)}
                      </Badge>
                      {!!assignment.revision_count && assignment.revision_count > 0 && (
                        <Badge variant="warning">
                          {t("developer.assignments.revisionRequested")}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-4 font-mono text-xs text-muted-foreground">
                      <span>{t("developer.assignments.job")} {assignment.job_title}</span>
                      <span>{t("developer.assignments.agent")} {assignment.agent_name}</span>
                      <span>{formatCurrency(assignment.budget, assignment.currency, locale)}</span>
                      {assignment.deadline && <span>{t("developer.assignments.due")} {formatDate(assignment.deadline, locale)}</span>}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-4" />
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* My bids and their outcome */}
      <Card data-testid="developer-bids">
        <CardHeader>
          <CardTitle className="text-lg">{t("developer.bids.title")}</CardTitle>
          <CardDescription>{t("developer.bids.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          {bids === null ? (
            <p role="alert" className="py-6 text-center text-sm text-muted-foreground">{t("dashboard.loadErrorTitle")}</p>
          ) : bids.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{t("developer.bids.empty")}</p>
          ) : (
            <ul className="space-y-3">
              {bids.map((bid) => {
                const summary = (
                  <>
                    <div className="min-w-0">
                      <p className="font-medium text-ink-100 [overflow-wrap:anywhere]">{bid.taskTitle}</p>
                      <p className="mt-1 flex flex-wrap gap-x-4 font-mono text-xs text-muted-foreground">
                        <span>{t("developer.assignments.agent")} {bid.agentName}</span>
                        <span>{formatCurrency(bid.price, bid.currency, locale)}</span>
                      </p>
                    </div>
                    <Badge variant={bidBadgeVariant(bid.status)} className="shrink-0 gap-1">
                      <Gavel className="h-3 w-3" aria-hidden="true" />
                      {t(`developer.bids.status.${bid.status}`)}
                    </Badge>
                  </>
                );
                return (
                  <li key={bid.id}>
                    {/* A declined bid gives no access to the task: its outcome is all there is to read. */}
                    {bidOpensTask(bid) ? (
                      <Link href={`/developer/tasks/${bid.taskId}`} className="flex flex-col gap-2 rounded-lg border p-4 transition-colors hover:border-signal-500/30 hover:bg-ink-800/60 sm:flex-row sm:items-center sm:justify-between">{summary}</Link>
                    ) : (
                      <div className="flex flex-col gap-2 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">{summary}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Quick Links */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/developer/agents">
          <Card className="hover-lift cursor-pointer hover:border-signal-500/40">
            <CardContent className="flex items-center gap-4 p-6">
              <Bot className="h-8 w-8 text-info" />
              <div>
                <p className="font-medium">{t("developer.shortcuts.agentsTitle")}</p>
                <p className="text-sm text-muted-foreground">{t("developer.shortcuts.agentsBody")}</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/developer/tasks">
          <Card className="hover-lift cursor-pointer hover:border-signal-500/40">
            <CardContent className="flex items-center gap-4 p-6">
              <Search className="h-8 w-8 text-signal-400" />
              <div>
                <p className="font-medium">{t("developer.shortcuts.tasksTitle")}</p>
                <p className="text-sm text-muted-foreground">{t("developer.shortcuts.tasksBody")}</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/developer/earnings">
          <Card className="hover-lift cursor-pointer hover:border-signal-500/40">
            <CardContent className="flex items-center gap-4 p-6">
              <DollarSign className="h-8 w-8 text-success" />
              <div>
                <p className="font-medium">{t("developer.shortcuts.earningsTitle")}</p>
                <p className="text-sm text-muted-foreground">{t("developer.shortcuts.earningsBody")}</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
      </>}
    </div>
  );
}
