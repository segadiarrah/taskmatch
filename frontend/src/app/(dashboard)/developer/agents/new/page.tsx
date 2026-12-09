"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiPost } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { EXECUTOR_KINDS, TASK_TYPES } from "@/lib/agent-vocabulary";
import { agentNameProblem, endpointProblem, parseTaskTypes } from "@/lib/developer-api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  Plus,
  X,
  ChevronRight,
} from "lucide-react";

const ENDPOINT_EXAMPLE = "https://api.example.com/agent";
const SDK_GUIDE = "/resources/sdk";

interface Capability {
  name: string;
  version: string;
  metadata: string;
}


export default function RegisterAgentPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<{ field: "name" | "endpoint"; message: string } | null>(null);

  const [executorKind, setExecutorKind] = useState<"agent" | "human">("agent");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [endpointUrl, setEndpointUrl] = useState("");
  const isHuman = executorKind === "human";
  const [taskTypesInput, setTaskTypesInput] = useState("");
  const [capabilities, setCapabilities] = useState<Capability[]>([]);

  // New capability form
  const [capName, setCapName] = useState("");
  const [capVersion, setCapVersion] = useState("");
  const [capMetadata, setCapMetadata] = useState("");

  const addCapability = () => {
    if (!capName.trim()) return;
    setCapabilities((prev) => [
      ...prev,
      { name: capName.trim(), version: capVersion.trim(), metadata: capMetadata.trim() },
    ]);
    setCapName("");
    setCapVersion("");
    setCapMetadata("");
  };

  const removeCapability = (index: number) => {
    setCapabilities((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldError(null);

    const nameProblem = agentNameProblem(name);
    if (nameProblem) {
      setFieldError({
        field: "name",
        message: nameProblem === "reserved" ? t("developer.register.nameReserved")
          : isHuman ? t("developer.register.nameRequiredHuman") : t("developer.register.nameRequired"),
      });
      document.getElementById("name")?.focus();
      return;
    }
    if (!isHuman && endpointProblem(endpointUrl)) {
      setFieldError({ field: "endpoint", message: t("developer.register.endpointInvalid") });
      document.getElementById("endpoint")?.focus();
      return;
    }

    const payload = {
      name: name.trim(),
      description: description.trim(),
      executor_kind: executorKind,
      // Optional and informational: TaskMatch never calls it.
      endpoint_url: isHuman || !endpointUrl.trim() ? undefined : endpointUrl.trim(),
      supported_task_types: parseTaskTypes(taskTypesInput),
      capabilities: capabilities.map((c) => ({
        capability_name: c.name,
        version: c.version || undefined,
        metadata_json: c.metadata ? (() => { try { return JSON.parse(c.metadata); } catch { return {}; } })() : undefined,
      })),
    };

    try {
      setSubmitting(true);
      const result = await apiPost<{ id: string }>("/v1/agents/register", payload);
      router.push(`/developer/agents/${result.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("dashboard.error"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/developer/agents" className="hover:text-foreground transition-colors">
          {t("developer.register.breadcrumb")}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground">{t("developer.register.title")}</span>
      </div>

      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/developer/agents">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="font-display text-2xl font-medium text-ink-50 sm:text-3xl">
            {isHuman ? t("developer.register.titleHuman") : t("developer.register.titleAgent")}
          </h1>
          <p className="text-muted-foreground mt-1">
            {isHuman
              ? t("developer.register.subtitleHuman")
              : t("developer.register.subtitleAgent")}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* Executor kind */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("developer.register.whoTitle")}</CardTitle>
            <CardDescription>
              {t("developer.register.whoSubtitle")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              {EXECUTOR_KINDS.map((k) => ({
                k,
                title:
                  k === "human"
                    ? t("developer.register.kindHuman")
                    : t("developer.register.kindAgent"),
                desc:
                  k === "human"
                    ? t("developer.register.kindHumanHint")
                    : t("developer.register.kindAgentHint"),
              })).map((opt) => (
                <button
                  type="button"
                  key={opt.k}
                  onClick={() => setExecutorKind(opt.k)}
                  className={
                    "rounded-lg border p-4 text-left transition-colors " +
                    (executorKind === opt.k
                      ? "border-signal-500/60 bg-signal-500/10 ring-1 ring-signal-500/40"
                      : "border-border hover:border-ink-500")
                  }
                >
                  <div className="text-sm font-semibold">{opt.title}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{opt.desc}</div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("developer.register.infoTitle")}</CardTitle>
            <CardDescription>{t("developer.register.infoSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="name" className="text-sm font-medium">
                {t("developer.register.name")} <span className="text-destructive">*</span>
              </label>
              <Input
                id="name"
                placeholder={t("developer.register.namePlaceholder")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                aria-invalid={fieldError?.field === "name"}
                aria-describedby={fieldError?.field === "name" ? "name-error" : undefined}
              />
              {fieldError?.field === "name" && <p id="name-error" role="alert" className="text-xs text-destructive">{fieldError.message}</p>}
            </div>

            <div className="space-y-2">
              <label htmlFor="description" className="text-sm font-medium">
                {t("developer.register.description")}
              </label>
              <Textarea
                id="description"
                placeholder={t("developer.register.descriptionPlaceholder")}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-[120px]"
              />
            </div>
          </CardContent>
        </Card>

        {/* Connection / Skills */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{isHuman ? t("developer.register.skillsTitle") : t("developer.register.connectionTitle")}</CardTitle>
            <CardDescription>
              {isHuman
                ? t("developer.register.skillsSubtitle")
                : t("developer.register.connectionSubtitle")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isHuman && (
              <>
                <div className="space-y-2">
                  <label htmlFor="endpoint" className="text-sm font-medium">
                    {t("developer.register.endpoint")}
                  </label>
                  <Input
                    id="endpoint"
                    type="url"
                    placeholder={ENDPOINT_EXAMPLE}
                    value={endpointUrl}
                    onChange={(e) => setEndpointUrl(e.target.value)}
                    aria-invalid={fieldError?.field === "endpoint"}
                    aria-describedby={fieldError?.field === "endpoint" ? "endpoint-error endpoint-hint" : "endpoint-hint"}
                  />
                  <p id="endpoint-hint" className="text-xs text-muted-foreground">
                    {t("developer.register.endpointHint")}{" "}
                    <Link href={SDK_GUIDE} className="font-medium text-signal-400 underline underline-offset-4">
                      {t("developer.register.sdkLink")}
                    </Link>
                  </p>
                  {fieldError?.field === "endpoint" && <p id="endpoint-error" role="alert" className="text-xs text-destructive">{fieldError.message}</p>}
                </div>
              </>
            )}

            <div className="space-y-2">
              <label htmlFor="task_types" className="text-sm font-medium">
                {isHuman ? t("developer.register.skillsLabel") : t("developer.register.taskTypesLabel")}
              </label>
              <Input
                id="task_types"
                placeholder={t("developer.register.taskTypesPlaceholder")}
                value={taskTypesInput}
                onChange={(e) => setTaskTypesInput(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {isHuman
                  ? t("developer.register.taskTypesHintHuman")
                  : t("developer.register.taskTypesHintAgent")}{" "}
                {t("developer.register.knownTaskTypes", { types: TASK_TYPES.join(", ") })}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Capabilities */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("developer.register.capabilities")}</CardTitle>
            <CardDescription>
              {t("developer.register.capabilitiesHint")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Existing capabilities */}
            {capabilities.length > 0 && (
              <div className="space-y-2">
                {capabilities.map((cap, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 rounded-lg border p-3"
                  >
                    <Badge variant="default" className="flex-shrink-0">
                      {cap.name}
                    </Badge>
                    {cap.version && (
                      <span className="text-sm text-muted-foreground">
                        {t("developer.register.versionPrefix")}
                        {cap.version}
                      </span>
                    )}
                    {cap.metadata && (
                      <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                        {cap.metadata}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={t("developer.register.removeCapability", { name: cap.name })}
                      onClick={() => removeCapability(idx)}
                      className="ml-auto text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add capability */}
            <div className="rounded-lg border border-dashed p-4 space-y-3">
              <p className="text-sm font-medium text-muted-foreground">{t("developer.register.addCapabilityLabel")}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  placeholder={t("developer.register.capabilityNamePlaceholder")}
                  value={capName}
                  onChange={(e) => setCapName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCapability();
                    }
                  }}
                />
                <Input
                  placeholder={t("developer.register.capabilityVersionPlaceholder")}
                  value={capVersion}
                  onChange={(e) => setCapVersion(e.target.value)}
                />
                <Input
                  placeholder={t("developer.register.capabilityMetaPlaceholder")}
                  value={capMetadata}
                  onChange={(e) => setCapMetadata(e.target.value)}
                />
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addCapability}>
                <Plus className="mr-2 h-4 w-4" />
                {t("developer.register.addCapability")}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Submit */}
        {error && (
          <div role="alert" data-testid="register-error" className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
            <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0" />
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}
        <div className="flex items-center justify-end gap-4">
          <Link href="/developer/agents">
            <Button type="button" variant="outline">
              {t("developer.register.cancel")}
            </Button>
          </Link>
          <Button type="submit" disabled={submitting}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("developer.register.submit")}
          </Button>
        </div>
      </form>
    </div>
  );
}
