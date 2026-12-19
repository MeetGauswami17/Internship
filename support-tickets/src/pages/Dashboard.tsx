
import { useCallback, useEffect, useState } from "react";
import supabase from "../lib/supabaseClient";
import type {
  Ticket,
  TicketStatus,
  TicketCategory,
} from "../types/database";
import PageHeader from "../components/ui/PageHeader";
import TicketTable from "../components/tickets/TicketTable";
import { TICKET_STATUS } from "../lib/triage";
import {
  CATEGORY_COLORS,
  PRIORITY_ORDER,
} from "../data/constants";

function Dashboard() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [statusFilter, setStatusFilter] = useState<
    "all" | TicketStatus
  >("all");

  const [categoryFilter, setCategoryFilter] = useState<
    "all" | TicketCategory
  >("all");

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data, error: dbError } = await supabase
        .from("tickets")
        .select("*")
        .order("created_at", { ascending: false });

      if (dbError) {
        throw dbError;
      }

      setTickets((data ?? []) as unknown as Ticket[]);
    } catch (err) {
      console.error("Error loading tickets:", err);
      setError("Unable to load tickets. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  // Calculate status counts from the original ticket list.
  const statusCounts: Record<"all" | TicketStatus, number> = {
    all: tickets.length,
    open: tickets.filter(
      (ticket) => ticket.status === TICKET_STATUS.OPEN
    ).length,
    in_progress: tickets.filter(
      (ticket) => ticket.status === TICKET_STATUS.IN_PROGRESS
    ).length,
    resolved: tickets.filter(
      (ticket) => ticket.status === TICKET_STATUS.RESOLVED
    ).length,
  };

  // Generate filter options from existing constants.
  const statusOptions = Object.values(TICKET_STATUS) as TicketStatus[];
  const categoryOptions = Object.keys(
    CATEGORY_COLORS
  ) as TicketCategory[];

  // Filter tickets before sorting.
  const visible = tickets
    .filter((ticket) =>
      statusFilter === "all"
        ? true
        : ticket.status === statusFilter
    )
    .filter((ticket) =>
      categoryFilter === "all"
        ? true
        : ticket.category === categoryFilter
    );

  // Sort a copy to preserve the original React state array.
  const sorted = [...visible].sort((a, b) => {
    const byPriority =
      PRIORITY_ORDER[b.priority] - PRIORITY_ORDER[a.priority];

    if (byPriority !== 0) return byPriority;

    return (
      new Date(a.created_at).getTime() -
      new Date(b.created_at).getTime()
    );
  });

  const hasActiveFilters =
    statusFilter !== "all" || categoryFilter !== "all";

  const clearFilters = () => {
    setStatusFilter("all");
    setCategoryFilter("all");
  };

  const formatLabel = (value: string) =>
    value.replace(/_/g, " ").replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );

  const chipClass = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-xs font-medium transition ${
      active
        ? "border-blue-500 bg-blue-500/20 text-blue-300"
        : "border-slate-700 bg-slate-800 text-slate-400 hover:border-slate-500 hover:text-white"
    }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          title="Tickets"
          subtitle="Every customer problem, newest first - AI already triaged them"
        />

        <button
          type="button"
          onClick={loadTickets}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
        >
          <svg
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="9"
              stroke="currentColor"
              strokeWidth="3"
            />
            <path
              className="opacity-75"
              d="M21 12a9 9 0 0 0-9-9"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          Refresh
        </button>
      </div>

      <p className="text-sm text-slate-400">
        {tickets.length} tickets - {sorted.length} shown
        <span className="ml-2 text-xs text-slate-500">
          · Sorted by priority
        </span>
      </p>

      {/* Status and category filters */}
      <div className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Status
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={statusFilter === "all"}
              onClick={() => setStatusFilter("all")}
              className={chipClass(statusFilter === "all")}
            >
              All ({statusCounts.all})
            </button>

            {statusOptions.map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={statusFilter === status}
                onClick={() => setStatusFilter(status)}
                className={chipClass(statusFilter === status)}
              >
                {formatLabel(status)} ({statusCounts[status]})
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Category
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={categoryFilter === "all"}
              onClick={() => setCategoryFilter("all")}
              className={chipClass(categoryFilter === "all")}
            >
              All
            </button>

            {categoryOptions.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={categoryFilter === category}
                onClick={() => setCategoryFilter(category)}
                className={chipClass(categoryFilter === category)}
              >
                {formatLabel(category)}
              </button>
            ))}
          </div>
        </div>

        {hasActiveFilters && (
          <div className="border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-blue-400 transition hover:text-blue-300 hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-400"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-10 text-center text-slate-400">
          Loading tickets...
        </div>
      ) : error ? null : sorted.length === 0 ? (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-10 text-center">
          <div className="mb-3 text-4xl">🎫</div>

          <h2 className="text-lg font-semibold text-white">
            {hasActiveFilters
              ? "No tickets match your filters"
              : "No tickets yet"}
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            {hasActiveFilters
              ? "Try changing your filters or clear them to see all tickets."
              : "No tickets have been submitted. Submit one from the home page."}
          </p>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 text-sm font-medium text-blue-400 hover:text-blue-300 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <TicketTable tickets={sorted} />
      )}
    </div>
  );
}

export default Dashboard;
