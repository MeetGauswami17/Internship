
import { useCallback, useEffect, useState } from "react";
import supabase from "../lib/supabaseClient";
import type { Ticket } from "../types/database";
import PageHeader from "../components/ui/PageHeader";
import TicketTable from "../components/tickets/TicketTable";
import { TICKET_STATUS } from "../lib/triage";
import { PRIORITY_ORDER } from "../data/constants";

function Dashboard() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  const openCount = tickets.filter(
    (ticket) => ticket.status === TICKET_STATUS.OPEN
  ).length;

  // Sort a copy to avoid mutating the React state array.
  const sorted = [...tickets].sort((a, b) => {
    const byPriority =
      PRIORITY_ORDER[b.priority] - PRIORITY_ORDER[a.priority];

    if (byPriority !== 0) return byPriority;

    return (
      new Date(a.created_at).getTime() -
      new Date(b.created_at).getTime()
    );
  });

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
        {tickets.length} tickets - {openCount} still open
        <span className="ml-2 text-xs text-slate-500">
          · Sorted by priority
        </span>
      </p>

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
      ) : error ? null : tickets.length === 0 ? (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-10 text-center">
          <div className="mb-3 text-4xl">🎫</div>

          <h2 className="text-lg font-semibold text-white">
            No tickets yet
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            No tickets have been submitted. Submit one from the home page.
          </p>
        </div>
      ) : (
        <TicketTable tickets={sorted} />
      )}
    </div>
  );
}

export default Dashboard;
