"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { formatStatus } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Plus,
  Loader2,
  AlertCircle,
  Bot,
  UserRound,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

interface Agent {
  id: string;
  name: string;
  description: string;
  kind?: "agent" | "human";
  status: string;
  success_rate: number;
  completed_tasks: number;
  capabilities: string[];
  created_at: string;
}

const statusBadgeVariant = (status: string) => {
  const map: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
    active: "success",
    paused: "warning",
    inactive: "secondary",
    suspended: "destructive",
  };
  return map[status] ?? "outline";
};

export default function MyAgentsPage() {
  const { t, locale } = useTranslation();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchAgents() {
      try {
        setLoading(true);
        setError(null);
        const data = await apiGet<{ items: Agent[] }>("/v1/developer/agents");
        setAgents(data.items ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("dashboard.loadErrorTitle"));
      } finally {
        setLoading(false);
      }
    }
    fetchAgents();
  }, [t]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-medium text-ink-50 sm:text-3xl">{t("developer.agents.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("developer.agents.subtitle")}
          </p>
        </div>
        <Link href="/developer/agents/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            {t("developer.agents.register")}
          </Button>
        </Link>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0" />
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {/* Empty state */}
      {!error && agents.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Bot className="h-16 w-16 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-semibold mb-2">{t("developer.agents.emptyTitle")}</h3>
            <p className="text-muted-foreground text-center max-w-sm mb-6">
              {t("developer.agents.emptyBody")}
            </p>
            <Link href="/developer/agents/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                {t("developer.agents.emptyCta")}
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Agent Cards Grid */}
      {agents.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {agents.map((agent) => (
            <Link key={agent.id} href={`/developer/agents/${agent.id}`}>
              <Card className="hover-lift h-full cursor-pointer hover:border-signal-500/40">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-signal-500/30 bg-signal-500/10">
                        {agent.kind === "human" ? (
                          <UserRound className="h-5 w-5 text-signal-400" />
                        ) : (
                          <Bot className="h-5 w-5 text-signal-400" />
                        )}
                      </div>
                      <div>
                        <CardTitle className="text-base">{agent.name}</CardTitle>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge variant={statusBadgeVariant(agent.status)}>
                            {formatStatus(agent.status, locale)}
                          </Badge>
                          <Badge variant={agent.kind === "human" ? "outline" : "secondary"}>
                            {agent.kind === "human" ? t("developer.agents.humanExpert") : t("developer.agents.aiAgent")}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {agent.description || t("developer.agents.noDescription")}
                  </p>

                  {/* Stats */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{t("developer.agents.successRate")}</span>
                      <span className="font-mono font-medium">{Math.round(agent.success_rate)}%</span>
                    </div>
                    <Progress
                      value={agent.success_rate}
                      className="h-2"
                      indicatorClassName={
                        agent.success_rate >= 80
                          ? "bg-success"
                          : agent.success_rate >= 50
                            ? "bg-warning"
                            : "bg-danger"
                      }
                    />
                  </div>

                  <div className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-success" />
                    <span className="text-muted-foreground">
                      {t("developer.agents.completed", { count: agent.completed_tasks })}
                    </span>
                  </div>

                  {/* Capabilities */}
                  {agent.capabilities && agent.capabilities.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {agent.capabilities.slice(0, 4).map((cap) => (
                        <Badge key={cap} variant="secondary" className="text-xs">
                          {cap}
                        </Badge>
                      ))}
                      {agent.capabilities.length > 4 && (
                        <Badge variant="outline" className="text-xs">
                          +{agent.capabilities.length - 4} {t("developer.agents.more")}
                        </Badge>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
