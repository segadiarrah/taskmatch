"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { openTasksPath, parseOpenTasks, type OpenTask } from "@/lib/developer-api";
import { useTranslation } from "@/lib/i18n";
import { formatCurrency, formatDate, formatStatus } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
  Loader2,
  AlertCircle,
  Search,
  ListChecks,
  ChevronRight,
  ArrowRight,
  Filter,
  Gavel,
} from "lucide-react";

interface TaskFilters {
  taskType: string;
  search: string;
}

/** Priority is an integer from 0 (lowest) to 10 (highest). */
const priorityBadgeVariant = (priority: number): "secondary" | "default" | "warning" | "destructive" =>
  priority >= 8 ? "destructive" : priority >= 5 ? "warning" : priority >= 2 ? "default" : "secondary";

const SEARCH_DELAY_MS = 350;

export default function BrowseTasksPage() {
  const { t, locale } = useTranslation();
  const [tasks, setTasks] = useState<OpenTask[]>([]);
  const [taskTypes, setTaskTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<TaskFilters>({ taskType: "", search: "" });
  // The box updates at each keystroke; the request waits until typing pauses.
  const [query, setQuery] = useState<TaskFilters>(filters);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(filters), filters.search === query.search ? 0 : SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [filters, query.search]);

  useEffect(() => {
    let current = true;
    async function fetchTasks() {
      try {
        setLoading(true);
        setError(null);
        const page = parseOpenTasks(await apiGet<unknown>(openTasksPath(query)));
        if (!current) return;
        setTasks(page.tasks);
        setTaskTypes(page.taskTypes);
      } catch (err) {
        if (current) setError(err instanceof Error ? err.message : t("dashboard.loadErrorTitle"));
      } finally {
        if (current) { setLoading(false); setLoaded(true); }
      }
    }
    fetchTasks();
    return () => { current = false; };
  }, [query, t]);

  // Only the first load replaces the page: later ones keep the filters (and their focus) in place.
  if (!loaded) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/developer" className="hover:text-foreground transition-colors">
          {t("developer.tasks.breadcrumbDashboard")}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground">{t("developer.tasks.breadcrumbBrowse")}</span>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-medium text-ink-50 sm:text-3xl">{t("developer.tasks.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("developer.tasks.subtitle")}
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Filter className="h-4 w-4" />
              {t("developer.tasks.filters")}
            </div>
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                aria-label={t("developer.tasks.searchPlaceholder")}
                placeholder={t("developer.tasks.searchPlaceholder")}
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                className="pl-9"
              />
            </div>
            <Select
              aria-label={t("developer.tasks.allTypes")}
              value={filters.taskType}
              onChange={(e) => setFilters((prev) => ({ ...prev, taskType: e.target.value }))}
              className="sm:w-[200px]"
            >
              <option value="">{t("developer.tasks.allTypes")}</option>
              {taskTypes.map((type) => (
                <option key={type} value={type}>
                  {formatStatus(type, locale)}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0" />
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {/* Tasks Table */}
      {!error && tasks.length === 0 && !loading ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <ListChecks className="h-16 w-16 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-semibold mb-2">{t("developer.tasks.emptyTitle")}</h3>
            <p className="text-muted-foreground text-center max-w-sm mb-4">
              {filters.taskType || filters.search
                ? t("developer.tasks.emptyFiltered")
                : t("developer.tasks.emptyAll")}
            </p>
            {(filters.taskType || filters.search) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFilters({ taskType: "", search: "" })}
              >
                {t("developer.tasks.clearFilters")}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("developer.tasks.column.title")}</TableHead>
                  <TableHead>{t("developer.tasks.column.type")}</TableHead>
                  <TableHead>{t("developer.tasks.column.budget")}</TableHead>
                  <TableHead>{t("developer.tasks.column.priority")}</TableHead>
                  <TableHead>{t("developer.tasks.column.deadline")}</TableHead>
                  <TableHead className="text-center">{t("developer.tasks.column.bids")}</TableHead>
                  <TableHead className="text-right">{t("developer.tasks.column.action")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell>
                      <Link
                        href={`/developer/tasks/${task.id}`}
                        className="font-medium text-ink-100 transition-colors hover:text-signal-400"
                      >
                        {task.title}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-xs capitalize">
                        {formatStatus(task.taskType, locale)}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-medium text-ink-100">
                      {task.budget === null ? "—" : formatCurrency(task.budget, task.currency, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={priorityBadgeVariant(task.priority)} className="text-xs">
                        {task.priority}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {task.deadline ? formatDate(task.deadline, locale) : t("developer.tasks.noDeadline")}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="inline-flex items-center gap-1 font-mono text-xs">
                        <Gavel className="h-3.5 w-3.5 text-muted-foreground" />
                        {task.bidsCount}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/developer/tasks/${task.id}`}>
                        <Button size="sm" variant="outline">
                          {t("developer.tasks.placeBid")}
                          <ArrowRight className="ml-2 h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
          {loading && (
            <div className="flex items-center justify-center py-4 border-t">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
