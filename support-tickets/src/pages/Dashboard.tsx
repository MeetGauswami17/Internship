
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

function Dashboard() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const [query, setQuery] = useState("");

  // URL is the source of truth for status and category filters.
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

    const { data, error: fetchError } = await supabase
      .from("tickets")
      .select("*")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
      setTickets([]);
    } else {
      setTickets((data ?? []) as Ticket[]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  // Update ticket status in Supabase.
  async function changeTicketStatus(
    ticketId: string,
    status: TicketStatus
  ) {
    setActionError("");

    const { error: updateError } = await supabase
      .from("tickets")
      .update({ status })
      .eq("id", ticketId);

    if (updateError) {
      setActionError(
        `Could not update ticket status: ${updateError.message}`
      );
      return;
    }

    await loadTickets();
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

  // Search first, then status, then category.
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

  // Clear search and all URL parameters.
  function clearFilters() {
    setQuery("");
    setParams(new URLSearchParams());
  }

  function formatLabel(value: string) {
    return value
      .replace("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function chipClass(active: boolean) {
    return active
      ? "border-blue-500 bg-blue-600 text-white"
      : "border-slate-600 bg-slate-800 text-slate-300 hover:border-slate-500 hover:bg-slate-700";
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Agent Dashboard" />

      {/* Ticket count and refresh */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-300">
            <span className="font-semibold text-white">
              {tickets.length} tickets
            </span>
            {" - "}
            <span className="font-semibold text-white">
              {sorted.length} shown
            </span>
            <span className="ml-2 text-xs text-slate-500">
              · Sorted by priority
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={loadTickets}
          disabled={loading}
          className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Search and filters */}
      <div className="space-y-5 rounded-xl border border-slate-700 bg-slate-900 p-4">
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
              xmlns="http://www.w3.org/2000/svg"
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
              placeholder="Search subject, customer name or email..."
              className="w-full rounded-lg border border-slate-600 bg-slate-800 py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />

            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-lg text-slate-400 hover:text-white"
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

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setStatusParam("all")}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${chipClass(
                statusFilter === "all"
              )}`}
            >
              All ({statusCounts.all})
            </button>

            {statusOptions.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusParam(status)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${chipClass(
                  statusFilter === status
                )}`}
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

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategoryParam("all")}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${chipClass(
                categoryFilter === "all"
              )}`}
            >
              All
            </button>

            {categoryOptions.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setCategoryParam(category)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${chipClass(
                  categoryFilter === category
                )}`}
              >
                {formatLabel(category)}
              </button>
            ))}
          </div>
        </div>

        {/* Clear all */}
        {hasActiveFilters && (
          <div>
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm font-medium text-blue-400 hover:text-blue-300"
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* Errors */}
      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {actionError}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          Failed to load tickets: {error}
        </div>
      )}

      {/* Ticket table and empty states */}
      {loading ? (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-8 text-center text-sm text-slate-400">
          Loading tickets...
        </div>
      ) : error ? null : tickets.length === 0 ? (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-8 text-center">
          <p className="font-medium text-white">No tickets yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Submitted tickets will appear here.
          </p>
        </div>
      ) : sorted.length === 0 ? (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-8 text-center">
          <p className="font-medium text-white">
            No tickets match your filters
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Try changing your search or filters.
          </p>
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
