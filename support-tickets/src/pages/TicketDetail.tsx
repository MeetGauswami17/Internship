
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import supabase from "../lib/supabaseClient";
import type { AiLog, Ticket } from "../types/database";
import type { CommentWithAgent } from "../components/tickets/CommentThread";

import PageHeader from "../components/ui/PageHeader";
import AiReasoningPanel from "../components/tickets/AiReasoningPanel";
import CommentThread from "../components/tickets/CommentThread";

import {
  CATEGORY_COLORS,
  PRIORITY_COLORS,
  STATUS_COLORS,
} from "../data/constants";

function TicketDetail() {
  const { id } = useParams<{ id: string }>();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [aiLogs, setAiLogs] = useState<AiLog[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [isRunningTriage, setIsRunningTriage] = useState(false);
  const [triageError, setTriageError] = useState("");

  const [comments, setComments] = useState<CommentWithAgent[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState("");

  // Fetch ticket details and AI logs.
  const fetchTicketAndLogs = useCallback(async () => {
    if (!id) {
      setError("Ticket ID is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const [ticketResult, logsResult] = await Promise.all([
      supabase
        .from("tickets")
        .select("*")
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
      setTicket(ticketResult.data as Ticket);
    }

    if (logsResult.error) {
      setTriageError(logsResult.error.message);
    } else {
      setAiLogs(logsResult.data ?? []);
    }

    setLoading(false);
  }, [id]);

  // Shared comments loader.
  // Used on initial page load and after a successful comment insert.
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

  // Run or rerun AI triage.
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

      await fetchTicketAndLogs();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to run AI triage. Please try again.";

      setTriageError(message);
    } finally {
      setIsRunningTriage(false);
    }
  };

  // Load ticket, AI logs, and comments when the page opens.
  useEffect(() => {
    void fetchTicketAndLogs();
    void loadComments();
  }, [fetchTicketAndLogs, loadComments]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950">
        <PageHeader
          title="Ticket Details"
          subtitle="View individual customer support tickets."
        />

        <main className="mx-auto max-w-6xl px-4 py-8">
          <p className="text-center text-sm text-slate-400">
            Loading ticket details...
          </p>
        </main>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="min-h-screen bg-slate-950">
        <PageHeader
          title="Ticket Details"
          subtitle="View individual customer support tickets."
        />

        <main className="mx-auto max-w-6xl px-4 py-8">
          <div className="rounded-xl border border-red-800 bg-red-950/30 p-6">
            <p className="text-sm text-red-300">
              {error || "Ticket not found."}
            </p>

            <Link
              to="/dashboard"
              className="mt-4 inline-block text-sm font-medium text-blue-400 hover:text-blue-300"
            >
              Back to Dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <PageHeader
        title="Ticket Details"
        subtitle="View individual customer support tickets."
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-white"
        >
          <span aria-hidden="true">&larr;</span>
          Back to Dashboard
        </Link>

        {/* Ticket header */}
        <section className="rounded-xl border border-slate-700 bg-slate-900 p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0">
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">
                Ticket #{ticket.id}
              </p>

              <h1 className="text-2xl font-bold text-white">
                {ticket.subject}
              </h1>

              <p className="mt-2 text-sm text-slate-400">
                Created{" "}
                {new Date(ticket.created_at).toLocaleString()}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  CATEGORY_COLORS[ticket.category]
                }`}
              >
                {ticket.category}
              </span>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  PRIORITY_COLORS[ticket.priority]
                }`}
              >
                {ticket.priority}
              </span>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  STATUS_COLORS[ticket.status]
                }`}
              >
                {ticket.status.replace("_", " ")}
              </span>
            </div>
          </div>
        </section>

        {/* AI triage panel */}
        <AiReasoningPanel
          logs={aiLogs}
          isRunning={isRunningTriage}
          error={triageError}
          onRerun={runTriage}
        />

        {/* Customer information */}
        <section className="rounded-xl border border-slate-700 bg-slate-900 p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">
            Customer Information
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Customer Name
              </p>
              <p className="mt-1 text-sm text-slate-200">
                {ticket.customer_name}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Customer Email
              </p>
              <p className="mt-1 break-all text-sm text-slate-200">
                {ticket.customer_email}
              </p>
            </div>
          </div>
        </section>

        {/* Ticket description */}
        <section className="rounded-xl border border-slate-700 bg-slate-900 p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">
            Ticket Description
          </h2>

          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-300">
            {ticket.description}
          </p>
        </section>

        {/* Comments thread */}
        <CommentThread
          ticketId={ticket.id}
          comments={comments}
          loading={commentsLoading}
          error={commentsError}
          onCommentAdded={loadComments}
        />
      </main>
    </div>
  );
}

export default TicketDetail;
