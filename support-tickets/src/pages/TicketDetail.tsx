import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import supabase from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";

import type {
  AiLog,
  Ticket,
  TicketStatus,
} from "../types/database";

import { TICKET_STATUS } from "../lib/triage";

import PageHeader from "../components/ui/PageHeader.jsx";
import AiReasoningPanel from "../components/tickets/AiReasoningPanel";
import CommentThread, {
  type CommentWithAgent,
} from "../components/tickets/CommentThread";

import {
  CATEGORY_COLORS,
  PRIORITY_COLORS,
  STATUS_COLORS,
} from "../data/constants";

type TicketWithAgent = Ticket & {
  agents?: { name: string } | null;
};

function formatStatusLabel(status: string) {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const { agent } = useAuth();

  const [ticket, setTicket] = useState<TicketWithAgent | null>(null);
  const [aiLogs, setAiLogs] = useState<AiLog[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [isRunningTriage, setIsRunningTriage] = useState(false);
  const [triageError, setTriageError] = useState("");

  const [comments, setComments] = useState<CommentWithAgent[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState("");

  const [actionError, setActionError] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  // Load ticket and AI reasoning
  const loadTicket = useCallback(async () => {
    if (!id) {
      setError("Ticket ID is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    setTriageError("");

    const [ticketResult, logsResult] = await Promise.all([
      supabase
        .from("tickets")
        .select("*, agents(name)")
        .eq("id", id)
        .maybeSingle(),

      supabase
        .from("ai_logs")
        .select("*")
        .eq("ticket_id", id)
        .order("created_at", { ascending: false }),
    ]);

    if (ticketResult.error) {
      setError(ticketResult.error.message);
      setTicket(null);
    } else if (!ticketResult.data) {
      setTicket(null);
    } else {
      setTicket(ticketResult.data as TicketWithAgent);
    }

    if (logsResult.error) {
      setTriageError(logsResult.error.message);
      setAiLogs([]);
    } else {
      setAiLogs(logsResult.data ?? []);
    }

    setLoading(false);
  }, [id]);

  // Update ticket status or assignment
  async function updateTicket(fields: Partial<Ticket>) {
    if (!id || isUpdating) return;

    setIsUpdating(true);
    setActionError("");

    try {
      const { error: updateError } = await supabase
        .from("tickets")
        .update(fields)
        .eq("id", id);

      if (updateError) {
        throw updateError;
      }

      await loadTicket();
    } catch {
      setActionError("Could not save the change. Please try again.");
    } finally {
      setIsUpdating(false);
    }
  }

  // Load ticket comments
  const loadComments = useCallback(async () => {
    if (!id) {
      setCommentsError("Ticket ID is missing.");
      setCommentsLoading(false);
      return;
    }

    setCommentsLoading(true);
    setCommentsError("");

    const { data, error: fetchError } = await supabase
      .from("ticket_comments")
      .select("*, agents(name)")
      .eq("ticket_id", id)
      .order("created_at", { ascending: true })
      .returns<CommentWithAgent[]>();

    if (fetchError) {
      setCommentsError(fetchError.message);
    } else {
      setComments(data ?? []);
    }

    setCommentsLoading(false);
  }, [id]);

  // Run AI triage again
  const runTriage = async () => {
    if (!id || isRunningTriage) return;

    setIsRunningTriage(true);
    setTriageError("");

    try {
      const { error: functionError } =
        await supabase.functions.invoke("triage-ticket", {
          body: { ticketId: id },
        });

      if (functionError) {
        throw functionError;
      }

      await loadTicket();
    } catch (err) {
      setTriageError(
        err instanceof Error
          ? err.message
          : "Unable to run AI triage. Please try again."
      );
    } finally {
      setIsRunningTriage(false);
    }
  };

  useEffect(() => {
    void loadTicket();
    void loadComments();
  }, [loadTicket, loadComments]);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950">
        <PageHeader
          title="Ticket Details"
          subtitle="View and manage customer support tickets."
        />

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center justify-center gap-4 rounded-xl border border-slate-700 bg-slate-900 py-16"
          >
            <div
              aria-hidden="true"
              className="h-9 w-9 animate-spin rounded-full border-4 border-slate-700 border-t-blue-500"
            />

            <p className="text-sm text-slate-300">
              Loading ticket details...
            </p>
          </div>
        </main>
      </div>
    );
  }

  // Error or ticket not found
  if (error || !ticket) {
    return (
      <div className="min-h-screen bg-slate-950">
        <PageHeader
          title="Ticket Details"
          subtitle="View and manage customer support tickets."
        />

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-6">
            <h2 className="mb-2 text-xl font-semibold text-white">
              {error ? "Unable to load ticket" : "Ticket not found"}
            </h2>

            <p role="alert" className="text-sm text-red-400">
              {error || "This ticket does not exist or is unavailable."}
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              {error && (
                <button
                  type="button"
                  onClick={() => void loadTicket()}
                  className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  Try again
                </button>
              )}

              <Link
                to="/dashboard"
                className="rounded-lg border border-slate-600 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                Back to Dashboard
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const isAssignedToMe =
    agent !== null && agent.id === ticket.assigned_to;

  const assigneeName = ticket.agents?.name;
  const isResolved = ticket.status === "resolved";

  return (
    <div className="min-h-screen bg-slate-950">
      <PageHeader
        title="Ticket Details"
        subtitle="View and manage customer support tickets."
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <Link
          to="/dashboard"
          className="mb-6 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <span aria-hidden="true">&larr;</span>
          Back to Dashboard
        </Link>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="min-w-0 space-y-6 lg:col-span-2">

            {/* Ticket summary */}
            <section
              className={`rounded-xl border p-4 transition-colors sm:p-6 ${
                isResolved
                  ? "border-emerald-800/70 bg-emerald-950/20"
                  : "border-slate-700 bg-slate-900"
              }`}
            >
              <div className="flex flex-col gap-4">
                <div className="min-w-0">
                  <p className="mb-2 break-all text-xs font-medium uppercase tracking-wider text-slate-400">
                    Ticket #{ticket.id}
                  </p>

                  <h1 className="break-words text-xl font-bold text-white sm:text-2xl">
                    {ticket.subject}
                  </h1>

                  <p className="mt-2 text-sm text-slate-400">
                    Created{" "}
                    {new Date(ticket.created_at).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${CATEGORY_COLORS[ticket.category]}`}
                  >
                    {ticket.category}
                  </span>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${PRIORITY_COLORS[ticket.priority]}`}
                  >
                    {ticket.priority}
                  </span>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_COLORS[ticket.status]}`}
                  >
                    {formatStatusLabel(ticket.status)}
                  </span>
                </div>
              </div>
            </section>

            {/* AI reasoning */}
            <AiReasoningPanel
              logs={aiLogs}
              isRunning={isRunningTriage}
              error={triageError}
              onRerun={runTriage}
            />

            {/* Customer information */}
            <section className="rounded-xl border border-slate-700 bg-slate-900 p-4 sm:p-6">
              <h2 className="mb-4 text-lg font-semibold text-white">
                Customer Information
              </h2>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Customer Name
                  </p>

                  <p className="mt-1 break-words text-sm text-slate-200">
                    {ticket.customer_name}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Customer Email
                  </p>

                  <p className="mt-1 break-all text-sm text-slate-200">
                    {ticket.customer_email}
                  </p>
                </div>
              </div>
            </section>

            {/* Ticket description */}
            <section className="rounded-xl border border-slate-700 bg-slate-900 p-4 sm:p-6">
              <h2 className="mb-4 text-lg font-semibold text-white">
                Ticket Description
              </h2>

              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-300">
                {ticket.description}
              </p>
            </section>

            {/* Comment thread */}
            <CommentThread
              ticketId={ticket.id}
              comments={comments}
              loading={commentsLoading}
              error={commentsError}
              onCommentAdded={loadComments}
            />
          </div>

          {/* Ticket controls */}
          <aside className="min-w-0 lg:col-span-1">
            <section className="rounded-xl border border-slate-700 bg-slate-900 p-4 sm:p-6">
              <h2 className="mb-5 text-lg font-semibold text-white">
                Ticket Controls
              </h2>

              <div>
                <label
                  htmlFor="ticket-status"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  Ticket Status
                </label>

                <select
                  id="ticket-status"
                  value={ticket.status}
                  disabled={isUpdating}
                  onChange={(event) =>
                    void updateTicket({
                      status: event.target.value as TicketStatus,
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {Object.values(TICKET_STATUS).map((status) => (
                    <option key={status} value={status}>
                      {formatStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-6 border-t border-slate-700 pt-5">
                <p className="mb-2 text-sm font-medium text-slate-300">
                  Assigned Agent
                </p>

                <p className="text-sm text-slate-400">
                  {assigneeName
                    ? `Assigned to ${assigneeName}`
                    : ticket.assigned_to
                      ? "Assigned agent"
                      : "Unassigned"}
                </p>
              </div>

              {agent && !isAssignedToMe && (
                <button
                  type="button"
                  onClick={() =>
                    void updateTicket({
                      assigned_to: agent.id,
                    })
                  }
                  disabled={isUpdating}
                  className="mt-5 w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isUpdating ? "Saving..." : "Assign to me"}
                </button>
              )}

              {isAssignedToMe && (
                <p className="mt-5 rounded-lg border border-emerald-800 bg-emerald-950/30 px-3 py-2 text-center text-sm font-medium text-emerald-400">
                  Assigned to you
                </p>
              )}

              {isUpdating && (
                <p
                  role="status"
                  className="mt-4 text-sm text-slate-400"
                >
                  Saving changes...
                </p>
              )}

              {actionError && (
                <p
                  role="alert"
                  className="mt-4 text-sm text-red-400"
                >
                  {actionError}
                </p>
              )}
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default TicketDetail;