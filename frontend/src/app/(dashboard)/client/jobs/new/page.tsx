"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ApiError, apiErrorMessage, apiPost } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import {
  ACCEPTED_DOCUMENT_EXTENSIONS,
  LIMITS,
  PRIORITIES,
  REQUIREMENT_TYPES,
  attachmentKey,
  isAcceptedDocument,
} from "@/lib/job-requirements";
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
  UploadCloud,
  FileText,
} from "lucide-react";

interface Requirement {
  requirement_type: string;
  description: string;
  priority: "low" | "medium" | "high" | "critical";
}

interface CreateJobPayload {
  title: string;
  raw_description: string;
  budget_min: number;
  budget_max: number;
  currency: string;
  deadline: string | null;
  auto_select_enabled: boolean;
  requirements: Requirement[];
}

interface UploadResult {
  documents?: { name: string; size: number; chars: number }[];
  ingested_chars?: number;
  total_documents?: number;
}

const CURRENCIES = ["EUR"];

const ACCEPTED_DOC_TYPES = ACCEPTED_DOCUMENT_EXTENSIONS.join(",");
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "/api";

/** Raised when at least one attachment was refused; each file carries its own message. */
class AttachmentsRefused extends Error {}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type SubmitPhase = "creating" | "uploading" | "planning";

export default function CreateJobPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [phase, setPhase] = useState<SubmitPhase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const currency = "EUR";
  const [deadline, setDeadline] = useState("");
  const [autoSelect, setAutoSelect] = useState(false);
  const [requirements, setRequirements] = useState<Requirement[]>([]);

  // Document attachments
  const [files, setFiles] = useState<File[]>([]);
  // Files already attached to the draft (by name and size): a retry never sends them twice.
  const [uploaded, setUploaded] = useState<Set<string>>(new Set());
  const [fileErrors, setFileErrors] = useState<Record<string, string>>({});
  const [refusedFiles, setRefusedFiles] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // New requirement form state
  const [newReqType, setNewReqType] = useState("skill");
  const [newReqDesc, setNewReqDesc] = useState("");
  const [newReqPriority, setNewReqPriority] = useState<Requirement["priority"]>("medium");

  const addRequirement = () => {
    if (!newReqDesc.trim()) return;
    setRequirements((prev) => [
      ...prev,
      { requirement_type: newReqType, description: newReqDesc.trim(), priority: newReqPriority },
    ]);
    setNewReqDesc("");
    setNewReqPriority("medium");
  };

  const removeRequirement = (index: number) => {
    setRequirements((prev) => prev.filter((_, i) => i !== index));
  };

  const addFiles = (incoming: FileList | File[] | null) => {
    if (!incoming) return;
    const list = Array.from(incoming);
    if (list.length === 0) return;
    // Formats TaskMatch cannot read are refused here, before anything is sent.
    const refused = list.filter((f) => !isAcceptedDocument(f.name));
    setRefusedFiles(refused.length ? t("client.new.unsupportedFiles", { names: refused.map((f) => f.name).join(", ") }) : null);
    const accepted = list.filter((f) => isAcceptedDocument(f.name));
    setFiles((prev) => {
      const seen = new Set(prev.map(attachmentKey));
      const merged = [...prev];
      for (const f of accepted) {
        const key = attachmentKey(f);
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(f);
        }
      }
      return merged;
    });
  };

  const removeFile = (index: number) => {
    const removed = files[index];
    setFiles((prev) => prev.filter((_, i) => i !== index));
    if (removed) {
      setFileErrors((prev) => {
        const next = { ...prev };
        delete next[attachmentKey(removed)];
        return next;
      });
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (submitting) return;
    addFiles(e.dataTransfer?.files ?? null);
  };

  /** Sends one file; the server reads it, or refuses it with a reason. */
  const uploadDocument = async (jobId: string, file: File): Promise<UploadResult> => {
    const formData = new FormData();
    formData.append("files", file);
    const token =
      typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
    let res: Response;
    try {
      res = await fetch(`${API_BASE}/v1/jobs/${jobId}/documents`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
    } catch {
      throw new Error(t("client.new.fileNetwork"));
    }
    if (!res.ok) {
      let body: unknown;
      try {
        body = await res.json();
      } catch {
        body = undefined;
      }
      throw new Error(apiErrorMessage(body, t("client.new.fileFailed"), res.status));
    }
    return (await res.json()) as UploadResult;
  };

  /**
   * Sends the attachments one by one, so a refused file is named next to its
   * own remove button and the others are kept. Throws if any was refused.
   */
  const uploadDocuments = async (jobId: string) => {
    const errors: Record<string, string> = {};
    const done = new Set(uploaded);
    for (const file of files) {
      const key = attachmentKey(file);
      if (done.has(key)) continue;
      try {
        await uploadDocument(jobId, file);
        done.add(key);
      } catch (failure) {
        errors[key] = failure instanceof Error ? failure.message : t("client.new.fileFailed");
      }
    }
    setUploaded(done);
    setFileErrors(errors);
    if (Object.keys(errors).length > 0) throw new AttachmentsRefused();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (submitting) return;

    // Validation
    if (!title.trim()) {
      setError(t("client.new.recovery.titleRequired"));
      return;
    }
    if (!description.trim()) {
      setError(t("client.new.recovery.descriptionRequired"));
      return;
    }
    const min = parseFloat(budgetMin);
    const max = parseFloat(budgetMax);
    if (isNaN(min) || min < 0) {
      setError(t("client.new.recovery.minInvalid"));
      return;
    }
    if (isNaN(max) || max < min) {
      setError(t("client.new.recovery.maxInvalid"));
      return;
    }

    const payload: CreateJobPayload = {
      title: title.trim(),
      raw_description: description.trim(),
      budget_min: min,
      budget_max: max,
      currency,
      deadline: deadline || null,
      auto_select_enabled: autoSelect,
      requirements,
    };

    let currentPhase: SubmitPhase = "creating";
    try {
      setSubmitting(true);
      let jobId = draftId;
      if (!jobId) {
        setPhase("creating");
        const result = await apiPost<{ id: string }>("/v1/jobs", payload);
        jobId = result.id;
        setDraftId(jobId);
      }
      if (files.some((f) => !uploaded.has(attachmentKey(f)))) {
        currentPhase = "uploading";
        setPhase(currentPhase);
        await uploadDocuments(jobId);
      }
      currentPhase = "planning";
      setPhase(currentPhase);
      await apiPost(`/v1/jobs/${jobId}/submit`, {});
      router.push(`/client/jobs/${jobId}`);
    } catch (failure) {
      if (failure instanceof AttachmentsRefused) {
        setError(t("client.new.recovery.uploadFailed"));
      } else if (failure instanceof ApiError) {
        // The server's own reason (a field over its limit, a refused state…), localized.
        setError(failure.message);
      } else {
        setError(currentPhase === "planning" ? t("client.new.recovery.planningFailed") : t("client.new.recovery.createFailed"));
      }
    } finally {
      setPhase(null);
      setSubmitting(false);
    }
  };

  const priorityVariant: Record<string, "secondary" | "info" | "warning" | "destructive"> = {
    low: "secondary",
    medium: "info",
    high: "warning",
    critical: "destructive",
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/client/jobs" className="hover:text-foreground transition-colors">
          {t("client.new.breadcrumb")}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground">{t("client.new.title")}</span>
      </div>

      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/client/jobs">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="font-display text-2xl font-medium text-ink-50 sm:text-3xl">{t("client.new.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("client.new.subtitle")}
          </p>
        </div>
      </div>

      {draftId && <div className="rounded-lg border border-ink-700 p-4 text-sm text-ink-300">
        <p>{t("client.new.recovery.savedDraft")}</p>
        <Link className="mt-2 inline-block text-signal-500 underline" href={`/client/jobs/${draftId}`}>{t("client.new.recovery.viewDraft")}</Link>
      </div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("client.new.details.title")}</CardTitle>
            <CardDescription>{t("client.new.details.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Once the draft exists, its details are saved; attachments stay editable. */}
            <fieldset disabled={submitting || draftId !== null} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="title" className="text-sm font-medium">
                {t("client.new.jobTitle")} <span className="text-destructive">*</span>
              </label>
              <Input
                id="title"
                placeholder={t("client.new.jobTitlePlaceholder")}
                value={title}
                maxLength={LIMITS.title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="description" className="text-sm font-medium">
                {t("client.new.description")} <span className="text-destructive">*</span>
              </label>
              <Textarea
                id="description"
                placeholder={t("client.new.descriptionPlaceholder")}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-[260px]"
                required
              />
              <p className="text-xs text-muted-foreground">
                {t("client.new.descriptionHelp")}
              </p>
            </div>
            </fieldset>

            {/* Document uploads */}
            <div className="space-y-2">
              <label htmlFor="documents" className="text-sm font-medium">
                {t("client.new.attachments")} <span className="text-muted-foreground font-normal">{t("client.new.optional")}</span>
              </label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!submitting) setDragActive(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                }}
                onDrop={handleDrop}
                onClick={() => {
                  if (!submitting) fileInputRef.current?.click();
                }}
                role="button"
                tabIndex={0}
                aria-describedby="documents-help"
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !submitting) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                  dragActive
                    ? "border-primary bg-primary/5"
                    : "border-input hover:border-primary/60 hover:bg-muted/40"
                } ${submitting ? "pointer-events-none opacity-60" : "cursor-pointer"}`}
              >
                <UploadCloud className="h-6 w-6 text-muted-foreground" />
                <p className="text-sm font-medium">
                  {t("client.new.dropFiles")} <span className="text-primary">{t("client.new.browse")}</span>
                </p>
                <p id="documents-help" className="text-xs text-muted-foreground">
                  {t("client.new.acceptedFiles")}
                </p>
                <input
                  ref={fileInputRef}
                  id="documents"
                  type="file"
                  multiple
                  accept={ACCEPTED_DOC_TYPES}
                  className="hidden"
                  onChange={(e) => {
                    addFiles(e.target.files);
                    // Reset so selecting the same file again re-triggers change.
                    e.target.value = "";
                  }}
                />
              </div>

              {refusedFiles && (
                <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  {refusedFiles}
                </p>
              )}

              {files.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {files.map((file, idx) => {
                    const fileError = fileErrors[attachmentKey(file)];
                    return (
                    <span key={`${attachmentKey(file)}:${idx}`} className="flex max-w-full flex-col gap-1">
                    <span
                      className={`inline-flex items-center gap-2 rounded-sm border bg-ink-800 py-1 pl-3 pr-1.5 font-mono text-xs ${fileError ? "border-destructive/60" : "border-ink-700"}`}
                    >
                      <FileText className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                      <span className="max-w-[220px] truncate font-medium" title={file.name}>
                        {file.name}
                      </span>
                      <span className="text-muted-foreground">{formatBytes(file.size)}</span>
                      {uploaded.has(attachmentKey(file)) ? (
                        // Already part of the saved draft's brief: it cannot be taken back here.
                        <span className="pr-1.5 text-success">{t("client.new.fileAttached")}</span>
                      ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFile(idx);
                        }}
                        disabled={submitting}
                        aria-label={t("client.new.removeFile", { name: file.name })}
                        className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      )}
                    </span>
                    {fileError && (
                      <span role="alert" className="max-w-md text-xs text-destructive">{fileError}</span>
                    )}
                    </span>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <fieldset disabled={submitting || draftId !== null} className="space-y-6">
        {/* Budget & Timeline */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("client.new.budget.title")}</CardTitle>
            <CardDescription>{t("client.new.budget.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <label htmlFor="budget_min" className="text-sm font-medium">
                  {t("client.new.minBudget")} <span className="text-destructive">*</span>
                </label>
                <Input
                  id="budget_min"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={budgetMin}
                  onChange={(e) => setBudgetMin(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="budget_max" className="text-sm font-medium">
                  {t("client.new.maxBudget")} <span className="text-destructive">*</span>
                </label>
                <Input
                  id="budget_max"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="currency" className="text-sm font-medium">
                  {t("client.new.currency")}
                </label>
                <Select
                  id="currency"
                  value={currency}
                  disabled
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="deadline" className="text-sm font-medium">
                {t("client.new.deadline")}
              </label>
              <Input
                id="deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {t("client.new.deadlineHelp")}
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-lg border p-4">
              <input
                id="auto_select"
                type="checkbox"
                checked={autoSelect}
                onChange={(e) => setAutoSelect(e.target.checked)}
                className="h-4 w-4 rounded border-input text-primary focus:ring-ring"
              />
              <div>
                <label htmlFor="auto_select" className="text-sm font-medium cursor-pointer">
                  {t("client.new.autoSelect")}
                </label>
                <p className="text-xs text-muted-foreground">
                  {t("client.new.autoSelectHelp")}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Requirements */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("client.new.requirements.title")}</CardTitle>
            <CardDescription>
              {t("client.new.requirements.subtitle")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Existing requirements */}
            {requirements.length > 0 && (
              <div className="space-y-2">
                {requirements.map((req, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 rounded-lg border p-3"
                  >
                    <Badge variant="outline" className="flex-shrink-0 capitalize">
                      {t(`client.new.reqType.${req.requirement_type}`)}
                    </Badge>
                    <span className="text-sm flex-1">{req.description}</span>
                    <Badge variant={priorityVariant[req.priority]} className="flex-shrink-0 capitalize">
                      {t(`client.new.priority.${req.priority}`)}
                    </Badge>
                    <button
                      type="button"
                      aria-label={t("client.new.removeRequirement", { number: idx + 1 })}
                      onClick={() => removeRequirement(idx)}
                      className="text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add new requirement */}
            <div className="rounded-lg border border-dashed p-4 space-y-3">
              <p className="text-sm font-medium text-muted-foreground">{t("client.new.addRequirementLabel")}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Select
                  value={newReqType}
                  onChange={(e) => setNewReqType(e.target.value)}
                >
                  {REQUIREMENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(`client.new.reqType.${type}`)}
                    </option>
                  ))}
                </Select>
                <Input
                  placeholder={t("client.new.requirementPlaceholder")}
                  aria-label={t("client.new.requirementPlaceholder")}
                  maxLength={LIMITS.requirement}
                  value={newReqDesc}
                  onChange={(e) => setNewReqDesc(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addRequirement();
                    }
                  }}
                />
                <Select
                  value={newReqPriority}
                  onChange={(e) => setNewReqPriority(e.target.value as Requirement["priority"])}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {t(`client.new.priority.${p}`)}
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addRequirement}>
                <Plus className="mr-2 h-4 w-4" />
                {t("client.new.addRequirement")}
              </Button>
            </div>
          </CardContent>
        </Card>

        </fieldset>
        {/* Error — beside the button that triggered it, so it is seen where the click happened. */}
        {error && (
          <div role="alert" className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
            <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0" />
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}
        {/* Submit */}
        <div className="flex items-center justify-end gap-4">
          <Link href="/client/jobs">
            <Button type="button" variant="outline">
              {t("client.new.cancel")}
            </Button>
          </Link>
          <Button type="submit" disabled={submitting}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {phase ? t(`client.new.phase.${phase}`) : draftId ? t("client.new.recovery.retry") : t("client.new.submit")}
          </Button>
        </div>
      </form>
    </div>
  );
}
