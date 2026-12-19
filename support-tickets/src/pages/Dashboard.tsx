import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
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

function isStatusFilter(
  value: string | null
): value is TicketStatus {
  return (
    value !== null &&
    (Object.values(TICKET_STATUS) as string[]).includes(value)
  );
}

function isCategoryFilter(
  value: string | null
): value is TicketCategory {
  return (
    value !== null &&
    (Object.keys(CATEGORY_COLORS) as string[]).includes(value)
  );
}

function formatLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function chipClass(active: boolean) {
  return `rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
    active
      ? "border-indigo-500 bg-indigo-600 text-white"
      : "border-slate-600 bg-slate-800 text-slate-300 hover:border-slate-500 hover:bg-slate-700"
  }`;
}

const secondaryButtonClass =
  "rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-50";

function Dashboard() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [query, setQuery] = useState("");

  // URL is the source of truth for filters.
  const [params, setParams] = useSearchParams();

  const statusParam = params.get("status");
  const categoryParam = params.get("category");

  const statusFilter: "all" | TicketStatus =
    isStatusFilter(statusParam) ? statusParam : "all";

  const categoryFilter: "all" | TicketCategory =
    isCategoryFilter(categoryParam) ? categoryParam : "all";

  // Load tickets from Supabase.
  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      if (!navigator.onLine) {
        setError(
          "You are offline. Please reconnect and refresh the dashboard."
        );
        return;
      }

      const { data, error: fetchError } = await supabase
        .from("tickets")
        .select("*")
        .order("created_at", { ascending: false });

      if (fetchError) {
        console.error("Ticket loading failed:", fetchError);
        setError("Could not load tickets. Please try again.");
        return;
      }

      setTickets((data ?? []) as Ticket[]);
    } catch (fetchError) {
      console.error("Ticket loading failed:", fetchError);

      setError(
        "Something went wrong while loading tickets. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  // Update ticket status in Supabase.
  async function changeTicketStatus(
    ticketId: string,
    status: TicketStatus
  ) {
    setActionError("");

    if (!navigator.onLine) {
      setActionError(
        "You are offline. Reconnect before updating a ticket."
      );
      return;
    }

    try {
      const { error: updateError } = await supabase
        .from("tickets")
        .update({ status })
        .eq("id", ticketId);

      if (updateError) {
        console.error("Ticket status update failed:", updateError);

        setActionError(
          "Could not update ticket status. Please try again."
        );
        return;
      }

      await loadTickets();
    } catch (updateError) {
      console.error("Ticket status update failed:", updateError);

      setActionError(
        "Something went wrong while updating the ticket."
      );
    }
  }

  // Update status in the URL.
  function setStatusParam(next: "all" | TicketStatus) {
    const nextParams = new URLSearchParams(params);

    if (next === "all") {
      nextParams.delete("status");
    } else {
      nextParams.set("status", next);
    }

    setParams(nextParams);
  }

  // Update category in the URL.
  function setCategoryParam(next: "all" | TicketCategory) {
    const nextParams = new URLSearchParams(params);

    if (next === "all") {
      nextParams.delete("category");
    } else {
      nextParams.set("category", next);
    }

    setParams(nextParams);
  }

  // Dynamic status counts.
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

  const statusOptions: TicketStatus[] = [
    TICKET_STATUS.OPEN,
    TICKET_STATUS.IN_PROGRESS,
    TICKET_STATUS.RESOLVED,
  ];

  const categoryOptions = Object.keys(
    CATEGORY_COLORS
  ) as TicketCategory[];

  // Search and filter tickets.
  const q = query.trim().toLowerCase();

  const visible = tickets
    .filter((ticket) => {
      const haystack = [
        ticket.subject,
        ticket.customer_name,
        ticket.customer_email,
      ]
        .join(" ")
        .toLowerCase();

      return q === "" || haystack.includes(q);
    })
    .filter(
      (ticket) =>
        statusFilter === "all" ||
        ticket.status === statusFilter
    )
    .filter(
      (ticket) =>
        categoryFilter === "all" ||
        ticket.category === categoryFilter
    );

  // Sort by priority, then oldest first.
  const sorted = [...visible].sort((a, b) => {
    const priorityDifference =
      PRIORITY_ORDER[b.priority] - PRIORITY_ORDER[a.priority];

    if (priorityDifference !== 0) {
      return priorityDifference;
    }

    return (
      new Date(a.created_at).getTime() -
      new Date(b.created_at).getTime()
    );
  });

  const hasActiveFilters =
    query.trim() !== "" ||
    statusFilter !== "all" ||
    categoryFilter !== "all";

  // Clear search and filter parameters.
  function clearFilters() {
    setQuery("");

    const nextParams = new URLSearchParams(params);

    nextParams.delete("status");
    nextParams.delete("category");

    setParams(nextParams);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent Dashboard"
        subtitle="Manage and review support tickets."
      />

      {/* Ticket count and refresh */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {loading ? (
            <p className="text-sm text-slate-400">
              Loading ticket counts...
            </p>
          ) : error ? (
            <p className="text-sm text-slate-400">
              Ticket counts unavailable
            </p>
          ) : (
            <p className="text-sm text-slate-300">
              <span className="font-semibold text-white">
                {tickets.length} tickets
              </span>

              {" — "}

              <span className="font-semibold text-white">
                {sorted.length} shown
              </span>

              <span className="ml-2 text-xs text-slate-400">
                · Sorted by priority
              </span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setActionError("");
            void loadTickets();
          }}
          disabled={loading}
          className={secondaryButtonClass}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {/* Search and filters */}
      <section className="space-y-5 rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-lg sm:p-6">
        {/* Search */}
        <div>
          <label
            htmlFor="ticket-search"
            className="mb-2 block text-sm font-medium text-slate-300"
          >
            Search tickets
          </label>

          <div className="relative">
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>

            <input
              id="ticket-search"
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search subject, name or email..."
              className="w-full rounded-lg border border-slate-700 bg-slate-800 py-3 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded text-xl text-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Status filters */}
        <div>
          <p className="mb-2 text-sm font-medium text-slate-300">
            Status
          </p>

          <div
            role="group"
            aria-label="Filter by status"
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={statusFilter === "all"}
              onClick={() => setStatusParam("all")}
              className={chipClass(statusFilter === "all")}
            >
              All ({statusCounts.all})
            </button>

            {statusOptions.map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={statusFilter === status}
                onClick={() => setStatusParam(status)}
                className={chipClass(statusFilter === status)}
              >
                {formatLabel(status)} ({statusCounts[status]})
              </button>
            ))}
          </div>
        </div>

        {/* Category filters */}
        <div>
          <p className="mb-2 text-sm font-medium text-slate-300">
            Category
          </p>

          <div
            role="group"
            aria-label="Filter by category"
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={categoryFilter === "all"}
              onClick={() => setCategoryParam("all")}
              className={chipClass(categoryFilter === "all")}
            >
              All
            </button>

            {categoryOptions.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={categoryFilter === category}
                onClick={() => setCategoryParam(category)}
                className={chipClass(categoryFilter === category)}
              >
                {formatLabel(category)}
              </button>
            ))}
          </div>
        </div>

        {/* Clear all filters */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="rounded text-sm font-medium text-indigo-400 hover:text-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            Clear all filters
          </button>
        )}
      </section>

      {/* Action errors */}
      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {actionError}
        </div>
      )}

      {/* Loading state */}
      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 p-8"
        >
          <div
            aria-hidden="true"
            className="h-8 w-8 animate-spin rounded-full border-4 border-slate-600 border-t-indigo-500"
          />

          <p className="text-sm text-slate-400">
            Loading tickets...
          </p>
        </div>
      ) : error ? (
        /* Error state */
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-center"
        >
          <p className="font-semibold text-red-300">
            Unable to load tickets
          </p>

          <p className="mt-2 text-sm text-slate-300">
            {error}
          </p>

          <button
            type="button"
            onClick={() => void loadTickets()}
            className={`mt-4 ${secondaryButtonClass}`}
          >
            Try again
          </button>
        </div>
      ) : tickets.length === 0 ? (
        /* Empty ticket state */
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-8 text-center">
          <h2 className="text-lg font-semibold text-white">
            No tickets yet
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Submitted tickets will appear here.
          </p>

          <button
            type="button"
            onClick={() => void loadTickets()}
            className={`mt-4 ${secondaryButtonClass}`}
          >
            Refresh tickets
          </button>
        </div>
      ) : sorted.length === 0 ? (
        /* Empty filter state */
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-8 text-center">
          <h2 className="text-lg font-semibold text-white">
            No matching tickets
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Try changing your search or clearing the filters.
          </p>

          <button
            type="button"
            onClick={clearFilters}
            className={`mt-4 ${secondaryButtonClass}`}
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <TicketTable
          tickets={sorted}
          onTicketStatusChange={changeTicketStatus}
        />
      )}
    </div>
  );
}

export default Dashboard;