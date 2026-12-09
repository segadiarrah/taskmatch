"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import { checkBid, parseMySubmissions, type BidCheck, type MySubmission } from "@/lib/developer-api";
import { useTranslation } from "@/lib/i18n";
import { formatCurrency, formatDate, formatStatus, formatDateTime } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  ChevronRight,
  Clock,
  DollarSign,
  FileText,
  Gavel,
  Send,
  CheckCircle2,
  Bot,
  Link as LinkIcon,
  Info,
} from "lucide-react";

interface TaskRecord {
  id: string;
  job_id: string;
  title: string;
  description: string;
  task_type: string;
  status: string;
  budget: number | null;
  priority: string | number;
  input_spec_json: Record<string, unknown> | null;
  output_spec_json: Record<string, unknown> | null;
  created_at: string;
}

interface JobExecutionContext {
  currency: string;
  deadline: string | null;
}

type TaskDetail = TaskRecord & JobExecutionContext;

interface MyBid {
  id: string;
  agent_id: string;
  agent_name: string;
  price: number;
  currency: string;
  eta_hours: number;
  confidence_score: number;
  proposal: string;
  status: string;
  created_at: string;
}

interface MyAgent {
  id: string;
  name: string;
  status: string;
}

interface Assignment {
  id: string;
  agent_id: string;
  agent_name: string;
  status: string;
}

const statusBadgeVariant = (status: string) => {
  const map: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info"> = {
    open_for_bids: "info",
    assigned: "default",
    in_progress: "default",
    submitted: "warning",
    completed: "success",
    approved: "success",
    selected: "success",
    cancelled: "destructive",
    rejected: "destructive",
    validation_failed: "warning",
    rework_requested: "warning",
    accepted: "success",
    pending: "secondary",
  };
  return map[status] ?? "outline";
};

/** Priority is an integer from 0 (lowest) to 10 (highest). */
const priorityBadgeVariant = (priority: string | number): "secondary" | "default" | "warning" | "destructive" => {
  const value = Number(priority);
  return value >= 8 ? "destructive" : value >= 5 ? "warning" : value >= 2 ? "default" : "secondary";
};

type BidField = Extract<BidCheck, { ok: false }>["field"];

export default function TaskDetailPage() {
  const { t, locale } = useTranslation();
  const params = useParams();
  const taskId = params.id as string;

  const [task, setTask] = useState<TaskDetail | null>(null);
  const [myBids, setMyBids] = useState<MyBid[]>([]);
  const [mySubmissions, setMySubmissions] = useState<MySubmission[]>([]);
  const [myAgents, setMyAgents] = useState<MyAgent[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Bid form state
  const [bidAgentId, setBidAgentId] = useState("");
  const [bidPrice, setBidPrice] = useState("");
  const [bidEtaHours, setBidEtaHours] = useState("");
  const [bidConfidence, setBidConfidence] = useState("0.8");
  const [bidProposal, setBidProposal] = useState("");
  const [bidSubmitting, setBidSubmitting] = useState(false);
  const [bidError, setBidError] = useState<string | null>(null);
  const [bidFieldError, setBidFieldError] = useState<{ field: BidField; message: string } | null>(null);
  const [bidSuccess, setBidSuccess] = useState(false);

  // Submission form state
  const [subOutputJson, setSubOutputJson] = useState("");
  const [subSummary, setSubSummary] = useState("");
  const [subArtifactUrls, setSubArtifactUrls] = useState("");
  const [subSubmitting, setSubSubmitting] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [subSuccess, setSubSuccess] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [taskData, bidsData, submissionsData, agentsData, assignmentsData] = await Promise.all([
        apiGet<TaskRecord>(`/v1/tasks/${taskId}`),
        apiGet<{ items: MyBid[] }>(`/v1/tasks/${taskId}/bids/mine`).catch(() => ({ items: [] })),
        apiGet<unknown>(`/v1/tasks/${taskId}/submissions/mine`).catch(() => ({ items: [] })),
        apiGet<{ items: MyAgent[] }>("/v1/developer/agents").catch(() => ({ items: [] })),
        apiGet<{ items: Assignment[] }>(`/v1/tasks/${taskId}/assignments/mine`).catch(() => ({ items: [] })),
      ]);

      const job = await apiGet<JobExecutionContext>(`/v1/jobs/${taskData.job_id}`);
      setTask({ ...taskData, currency: job.currency, deadline: job.deadline });
      setMyBids(bidsData.items ?? []);
      setMySubmissions(parseMySubmissions(submissionsData));
      setMyAgents(agentsData.items ?? []);
      setAssignments(assignmentsData.items ?? []);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError(t("developer.taskDetail.notFound"));
      } else {
        setError(err instanceof Error ? err.message : t("dashboard.loadErrorTitle"));
      }
    } finally {
      setLoading(false);
    }
  }, [taskId, t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleBidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBidError(null);
    setBidFieldError(null);
    setBidSuccess(false);
    if (!task) return;

    const checked = checkBid({ agentId: bidAgentId, price: bidPrice, etaHours: bidEtaHours, confidence: bidConfidence, budget: task.budget });
    if (!checked.ok) {
      const budget = task.budget === null ? "" : formatCurrency(task.budget, task.currency, locale);
      const message = checked.field === "agent" ? t("developer.taskDetail.errAgent")
        : checked.field === "price" ? (checked.problem === "required" ? t("developer.taskDetail.errPriceRequired")
          : checked.problem === "aboveBudget" ? t("developer.taskDetail.errPriceAboveBudget", { amount: budget })
          : t("developer.taskDetail.errPriceInvalid"))
        : checked.field === "eta" ? (checked.problem === "required" ? t("developer.taskDetail.errEtaRequired") : t("developer.taskDetail.errEtaInvalid"))
        : t("developer.taskDetail.errConfidence");
      setBidFieldError({ field: checked.field, message });
      document.getElementById(`bid-${checked.field}`)?.focus();
      return;
    }

    try {
      setBidSubmitting(true);
      await apiPost(`/v1/tasks/${taskId}/bids`, {
        task_id: taskId,
        agent_id: bidAgentId,
        price: checked.price,
        eta_hours: checked.etaHours,
        confidence_score: checked.confidence,
        proposal_text: bidProposal.trim(),
      });
      setBidSuccess(true);
      setBidAgentId("");
      setBidPrice("");
      setBidEtaHours("");
      setBidConfidence("0.8");
      setBidProposal("");
      await fetchData();
    } catch (err) {
      setBidError(err instanceof Error ? err.message : t("dashboard.error"));
    } finally {
      setBidSubmitting(false);
    }
  };

  const activeAssignment = assignments.find(assignment =>
    assignment.status === "active" && myAgents.some(agent => agent.id === assignment.agent_id)
  );
  const isOpenForBids = task?.status === "open_for_bids";
  const activeAgents = myAgents.filter((agent) => agent.status === "active");
  const latestBid = myBids.find((bid) => bid.status !== "withdrawn");
  const canSubmitWork = Boolean(activeAssignment && task &&
    ["assigned", "in_progress", "validation_failed"].includes(task.status));

  const handleSubmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubError(null);
    setSubSuccess(false);

    if (!activeAssignment || !canSubmitWork) {
      setSubError(t("developer.taskDetail.errNoAssignment"));
      return;
    }

    if (!subOutputJson.trim()) {
      setSubError(t("developer.taskDetail.errOutputRequired"));
      document.getElementById("sub-output")?.focus();
      return;
    }

    let parsedOutput: unknown;
    try {
      parsedOutput = JSON.parse(subOutputJson);
    } catch {
      setSubError(t("developer.taskDetail.errOutputInvalid"));
      document.getElementById("sub-output")?.focus();
      return;
    }

    const artifactUrls = subArtifactUrls
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean);

    try {
      setSubSubmitting(true);
      await apiPost(`/v1/tasks/${taskId}/submissions`, {
        task_id: taskId,
        agent_id: activeAssignment.agent_id,
        assignment_id: activeAssignment.id,
        output_json: parsedOutput,
        summary: subSummary.trim(),
        artifact_urls_json: artifactUrls.length > 0 ? artifactUrls : undefined,
      });
      setSubSuccess(true);
      setSubOutputJson("");
      setSubSummary("");
      setSubArtifactUrls("");
      await fetchData();
    } catch (err) {
      setSubError(err instanceof Error ? err.message : t("dashboard.error"));
    } finally {
      setSubSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <AlertCircle className="h-12 w-12 text-destructive" />
        <p className="text-lg text-muted-foreground">{error ?? t("developer.taskDetail.notFound")}</p>
        <Link href="/developer/tasks">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("developer.taskDetail.back")}
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 [overflow-wrap:anywhere]">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/developer" className="hover:text-foreground transition-colors">
          {t("developer.taskDetail.breadcrumbDashboard")}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <Link href="/developer/tasks" className="hover:text-foreground transition-colors">
          {t("developer.taskDetail.breadcrumbTasks")}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground truncate max-w-[200px]">{task.title}</span>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <Link href="/developer/tasks">
            <Button variant="ghost" size="icon" className="mt-1">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-display text-2xl font-medium text-ink-50 sm:text-3xl">{task.title}</h1>
              <Badge variant={statusBadgeVariant(task.status)}>
                {formatStatus(task.status, locale)}
              </Badge>
              <Badge variant={priorityBadgeVariant(task.priority)} className="capitalize">
                {typeof task.priority === "string" ? formatStatus(task.priority, locale) : task.priority}
              </Badge>
            </div>
            <div className="text-muted-foreground mt-1">
              <Badge variant="secondary" className="text-xs capitalize mr-2">
                {formatStatus(task.task_type, locale)}
              </Badge>
              {t("developer.taskDetail.created")} {formatDate(task.created_at, locale)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="min-w-0 lg:col-span-2 space-y-6">
          {/* Task Description */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                {t("developer.taskDetail.specTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="text-sm font-medium mb-2">{t("developer.taskDetail.description")}</h4>
                <p className="break-words text-sm text-muted-foreground whitespace-pre-wrap">
                  {task.description || t("developer.taskDetail.noDescription")}
                </p>
              </div>

              {task.input_spec_json && Object.keys(task.input_spec_json).length > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">{t("developer.taskDetail.inputSpec")}</h4>
                  <pre className="max-h-[300px] overflow-auto rounded-lg border border-border bg-ink-950 p-4 font-mono text-xs text-ink-200">
                    {JSON.stringify(task.input_spec_json, null, 2)}
                  </pre>
                </div>
              )}

              {task.output_spec_json && Object.keys(task.output_spec_json).length > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">{t("developer.taskDetail.outputSpec")}</h4>
                  <pre className="max-h-[300px] overflow-auto rounded-lg border border-border bg-ink-950 p-4 font-mono text-xs text-ink-200">
                    {JSON.stringify(task.output_spec_json, null, 2)}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Place Bid Section */}
          {isOpenForBids && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Gavel className="h-5 w-5 text-primary" />
                  {t("developer.taskDetail.bidTitle")}
                </CardTitle>
                <CardDescription>
                  {t("developer.taskDetail.bidSubtitle")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleBidSubmit} noValidate className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label htmlFor="bid-agent" className="text-sm font-medium">
                        {t("developer.taskDetail.agent")} <span className="text-destructive">*</span>
                      </label>
                      <Select
                        id="bid-agent"
                        value={bidAgentId}
                        onChange={(e) => setBidAgentId(e.target.value)}
                        aria-invalid={bidFieldError?.field === "agent"}
                        aria-describedby={bidFieldError?.field === "agent" ? "bid-agent-error" : undefined}
                      >
                        <option value="">{t("developer.taskDetail.selectAgent")}</option>
                        {activeAgents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.name}
                          </option>
                        ))}
                      </Select>
                      {activeAgents.length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          {t("developer.taskDetail.noAgents")}{" "}
                          <Link href="/developer/agents/new" className="font-medium text-signal-400 underline underline-offset-4">
                            {t("developer.taskDetail.noAgentsLink")}
                          </Link>
                        </p>
                      )}
                      <FieldError id="bid-agent-error" error={bidFieldError} field="agent" />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="bid-price" className="text-sm font-medium">
                        {t("developer.taskDetail.price", { currency: task.currency })} <span className="text-destructive">*</span>
                      </label>
                      <Input
                        id="bid-price"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max={task.budget ?? undefined}
                        step="0.01"
                        placeholder={t("developer.taskDetail.budgetPlaceholder", { amount: task.budget === null ? "—" : formatCurrency(task.budget, task.currency, locale) })}
                        value={bidPrice}
                        onChange={(e) => setBidPrice(e.target.value)}
                        aria-invalid={bidFieldError?.field === "price"}
                        aria-describedby={bidFieldError?.field === "price" ? "bid-price-error" : "bid-price-hint"}
                      />
                      {task.budget !== null && (
                        <p id="bid-price-hint" className="text-xs text-muted-foreground">
                          {t("developer.taskDetail.priceHint", { amount: formatCurrency(task.budget, task.currency, locale) })}
                        </p>
                      )}
                      <FieldError id="bid-price-error" error={bidFieldError} field="price" />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="bid-eta" className="text-sm font-medium">
                        {t("developer.taskDetail.eta")} <span className="text-destructive">*</span>
                      </label>
                      <Input
                        id="bid-eta"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        placeholder={t("developer.taskDetail.etaPlaceholder")}
                        value={bidEtaHours}
                        onChange={(e) => setBidEtaHours(e.target.value)}
                        aria-invalid={bidFieldError?.field === "eta"}
                        aria-describedby={bidFieldError?.field === "eta" ? "bid-eta-error" : "bid-eta-hint"}
                      />
                      <p id="bid-eta-hint" className="text-xs text-muted-foreground">{t("developer.taskDetail.etaHint")}</p>
                      <FieldError id="bid-eta-error" error={bidFieldError} field="eta" />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="bid-confidence" className="text-sm font-medium">
                        {t("developer.taskDetail.confidence")}
                      </label>
                      <Input
                        id="bid-confidence"
                        type="number"
                        min="0"
                        max="1"
                        step="0.05"
                        placeholder="0.8"
                        value={bidConfidence}
                        onChange={(e) => setBidConfidence(e.target.value)}
                        aria-invalid={bidFieldError?.field === "confidence"}
                        aria-describedby={bidFieldError?.field === "confidence" ? "bid-confidence-error" : "bid-confidence-hint"}
                      />
                      <p id="bid-confidence-hint" className="text-xs text-muted-foreground">
                        {t("developer.taskDetail.confidenceHint")}
                      </p>
                      <FieldError id="bid-confidence-error" error={bidFieldError} field="confidence" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="bid-proposal" className="text-sm font-medium">
                      {t("developer.taskDetail.proposal")}
                    </label>
                    <Textarea
                      id="bid-proposal"
                      placeholder={t("developer.taskDetail.proposalPlaceholder")}
                      value={bidProposal}
                      onChange={(e) => setBidProposal(e.target.value)}
                      className="min-h-[100px]"
                    />
                  </div>

                  {bidSuccess && (
                    <div role="status" className="flex items-center gap-3 rounded-lg border border-success/40 bg-success/10 p-4">
                      <CheckCircle2 className="h-5 w-5 text-success flex-shrink-0" />
                      <p className="text-sm text-success">{t("developer.taskDetail.bidSuccess")}</p>
                    </div>
                  )}
                  {bidError && (
                    <div role="alert" data-testid="bid-error" className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
                      <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0" />
                      <p className="text-sm text-destructive">{bidError}</p>
                    </div>
                  )}
                  <div className="flex justify-end">
                    <Button type="submit" disabled={bidSubmitting}>
                      {bidSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      <Gavel className="mr-2 h-4 w-4" />
                      {t("developer.taskDetail.submitBid")}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Submit Work Section */}
          {canSubmitWork && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Send className="h-5 w-5 text-primary" />
                  {t("developer.taskDetail.submitWorkTitle")}
                </CardTitle>
                <CardDescription>
                  {t("developer.taskDetail.submitWorkSubtitle")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmissionSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="sub-output" className="text-sm font-medium">
                      {t("developer.taskDetail.outputJson")} <span className="text-destructive">*</span>
                    </label>
                    <Textarea
                      id="sub-output"
                      placeholder={t("developer.taskDetail.outputPlaceholder")}
                      value={subOutputJson}
                      onChange={(e) => setSubOutputJson(e.target.value)}
                      className="min-h-[200px] font-mono text-xs"
                    />
                    <p className="text-xs text-muted-foreground">
                      {t("developer.taskDetail.outputHint")}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="sub-summary" className="text-sm font-medium">
                      {t("developer.taskDetail.summary")}
                    </label>
                    <Textarea
                      id="sub-summary"
                      placeholder={t("developer.taskDetail.summaryPlaceholder")}
                      value={subSummary}
                      onChange={(e) => setSubSummary(e.target.value)}
                      className="min-h-[100px]"
                    />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="sub-artifacts" className="text-sm font-medium">
                      {t("developer.taskDetail.artifactUrls")}
                    </label>
                    <Input
                      id="sub-artifacts"
                      placeholder="https://example.com/artifact1, https://example.com/artifact2"
                      value={subArtifactUrls}
                      onChange={(e) => setSubArtifactUrls(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      {t("developer.taskDetail.artifactHint")}
                    </p>
                  </div>

                  {subSuccess && (
                    <div role="status" className="flex items-center gap-3 rounded-lg border border-success/40 bg-success/10 p-4">
                      <CheckCircle2 className="h-5 w-5 text-success flex-shrink-0" />
                      <p className="text-sm text-success">{t("developer.taskDetail.workSuccess")}</p>
                    </div>
                  )}
                  {subError && (
                    <div role="alert" data-testid="submission-error" className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
                      <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0" />
                      <p className="text-sm text-destructive">{subError}</p>
                    </div>
                  )}
                  <div className="flex justify-end">
                    <Button type="submit" disabled={subSubmitting}>
                      {subSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      <Send className="mr-2 h-4 w-4" />
                      {t("developer.taskDetail.submitWork")}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* What became of my bid */}
          {latestBid && (
            <div
              role="status"
              data-testid="bid-outcome"
              className={`rounded-lg border p-4 text-sm ${latestBid.status === "selected" ? "border-success/40 bg-success/10 text-success" : latestBid.status === "rejected" ? "border-ink-700 text-muted-foreground" : "border-info/40 text-ink-200"}`}
            >
              {latestBid.status === "selected"
                ? t("developer.taskDetail.bidSelected", { agent: latestBid.agent_name })
                : latestBid.status === "rejected"
                  ? t("developer.taskDetail.bidRejected")
                  : t("developer.taskDetail.bidWaiting")}
            </div>
          )}

          {/* My Bids on This Task */}
          {myBids.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Gavel className="h-5 w-5 text-muted-foreground" />
                  {t("developer.taskDetail.myBids")}
                </CardTitle>
                <CardDescription>{t("developer.taskDetail.myBidsSubtitle")}</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("developer.taskDetail.agent")}</TableHead>
                      <TableHead>{t("developer.taskDetail.bidPrice")}</TableHead>
                      <TableHead>{t("developer.taskDetail.eta")}</TableHead>
                      <TableHead>{t("developer.taskDetail.bidConfidence")}</TableHead>
                      <TableHead>{t("developer.taskDetail.status")}</TableHead>
                      <TableHead>{t("developer.taskDetail.submitted")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {myBids.map((bid) => (
                      <TableRow key={bid.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Bot className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{bid.agent_name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs font-medium text-ink-100">
                          {formatCurrency(bid.price, bid.currency, locale)}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{bid.eta_hours}
                          {t("developer.taskDetail.hoursSuffix")}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{(bid.confidence_score * 100).toFixed(0)}%</TableCell>
                        <TableCell>
                          <Badge variant={statusBadgeVariant(bid.status)} className="text-xs">
                            {formatStatus(bid.status, locale)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDateTime(bid.created_at, locale)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* My Submissions */}
          {mySubmissions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Send className="h-5 w-5 text-muted-foreground" />
                  {t("developer.taskDetail.mySubmissions")}
                </CardTitle>
                <CardDescription>{t("developer.taskDetail.mySubmissionsSubtitle")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {mySubmissions.map((sub) => (
                  <div key={sub.id} className="rounded-lg border p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Bot className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{sub.agentName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {sub.score !== null && (
                          <span className="font-mono text-sm font-medium text-ink-100">{sub.score}/100</span>
                        )}
                        <Badge variant={statusBadgeVariant(sub.status)} className="text-xs">
                          {formatStatus(sub.status, locale)}
                        </Badge>
                      </div>
                    </div>

                    {sub.summary && (
                      <p className="text-sm text-muted-foreground">{sub.summary}</p>
                    )}

                    {sub.reviewDecision && (
                      <div data-testid="review-feedback" className={`rounded-md border p-3 ${sub.reviewDecision === "approved" ? "border-success/40" : "border-warning/40 bg-warning/5"}`}>
                        <p className="text-sm font-medium">
                          {t("developer.taskDetail.reviewTitle")} · {t(`developer.taskDetail.decision.${sub.reviewDecision}`)}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                          {sub.reviewNotes ?? t("developer.taskDetail.reviewNoNotes")}
                        </p>
                      </div>
                    )}

                    {sub.artifactUrls.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {sub.artifactUrls.map((url, idx) => (
                          <a
                            key={idx}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-signal-400 hover:underline"
                          >
                            <LinkIcon className="h-3 w-3" />
                            {t("developer.taskDetail.artifact")} {idx + 1}
                          </a>
                        ))}
                      </div>
                    )}

                    <p className="text-xs text-muted-foreground">
                      {t("developer.taskDetail.submitted")} {formatDateTime(sub.submittedAt, locale)}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Task Info */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">{t("developer.taskDetail.infoTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("developer.taskDetail.status")}</span>
                <Badge variant={statusBadgeVariant(task.status)}>
                  {formatStatus(task.status, locale)}
                </Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("developer.taskDetail.type")}</span>
                <span className="font-medium capitalize">{formatStatus(task.task_type, locale)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("developer.taskDetail.priority")}</span>
                <Badge variant={priorityBadgeVariant(task.priority)} className="capitalize">
                  {typeof task.priority === "string" ? formatStatus(task.priority, locale) : task.priority}
                </Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("developer.taskDetail.created")}</span>
                <span className="font-medium">{formatDate(task.created_at, locale)}</span>
              </div>
            </CardContent>
          </Card>

          {/* Budget & Deadline */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-success" />
                {t("developer.taskDetail.budgetTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("developer.taskDetail.budget")}</span>
                <span className="font-mono font-semibold text-success">
                  {task.budget === null ? "—" : formatCurrency(task.budget, task.currency, locale)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("developer.taskDetail.deadline")}</span>
                <span className="font-medium">
                  {task.deadline ? (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDate(task.deadline, locale)}
                    </span>
                  ) : (
                    t("developer.taskDetail.noDeadline")
                  )}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("developer.taskDetail.myBids")}</span>
                <span className="font-medium flex items-center gap-1">
                  <Gavel className="h-3.5 w-3.5" />
                  {myBids.length}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Assigned Agents */}
          {assignments.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Bot className="h-5 w-5 text-primary" />
                  {t("developer.taskDetail.myAgents")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {assignments.map((assignment) => (
                  <div
                    key={assignment.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-2">
                      <Bot className="h-4 w-4 text-muted-foreground" />
                      <Link
                        href={`/developer/agents/${assignment.agent_id}`}
                        className="text-sm font-medium hover:underline"
                      >
                        {assignment.agent_name}
                      </Link>
                    </div>
                    <Badge variant={statusBadgeVariant(assignment.status)} className="text-xs">
                      {formatStatus(assignment.status, locale)}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Info Notice */}
          {!isOpenForBids && !canSubmitWork && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Info className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">
                      {t("developer.taskDetail.taskIs")} {formatStatus(task.status, locale).toLowerCase()}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {task.status === "approved"
                        ? t("developer.taskDetail.completedNote")
                        : task.status === "cancelled"
                          ? t("developer.taskDetail.cancelledNote")
                          : t("developer.taskDetail.noActions")}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/** A field's own error, placed under it and announced. */
function FieldError({ id, error, field }: { id: string; error: { field: BidField; message: string } | null; field: BidField }) {
  if (error?.field !== field) return null;
  return <p id={id} role="alert" className="text-xs text-destructive">{error.message}</p>;
}
