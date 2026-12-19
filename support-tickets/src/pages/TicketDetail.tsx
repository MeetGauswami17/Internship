
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import supabase from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import type { AiLog, Ticket} from "../types/database";
import PageHeader from "../components/ui/PageHeader";
import AiReasoningPanel from "../components/tickets/AiReasoningPanel";
import CommentThread, {
  type CommentWithAgent,
} from "../components/tickets/CommentThread";
import {
  CATEGORY_COLORS,
  PRIORITY_COLORS,
  STATUS_COLORS,
} from "../data/constants";

function formatRelativeTime(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }

  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absoluteSeconds = Math.abs(seconds);

  const formatter = new Intl.RelativeTimeFormat("en", {
    numeric: "auto",
  });

  if (absoluteSeconds < 60) {
    return formatter.format(seconds, "second");
  }

  if (absoluteSeconds < 3600) {
    return formatter.format(Math.round(seconds / 60), "minute");
  }

  if (absoluteSeconds < 86400) {
    return formatter.format(Math.round(seconds / 3600), "hour");
  }

  if (absoluteSeconds < 604800) {
    return formatter.format(Math.round(seconds / 86400), "day");
  }

  if (absoluteSeconds < 2592000) {
    return formatter.format(Math.round(seconds / 604800), "week");
  }

  if (absoluteSeconds < 31536000) {
    return formatter.format(Math.round(seconds / 2592000), "month");
  }

  return formatter.format(Math.round(seconds / 31536000), "year");
}

function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const { agent } = useAuth();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [aiLogs, setAiLogs] = useState<AiLog[]>([]);
  const [comments, setComments] = useState<CommentWithAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState("");
  const [error, setError] = useState("");
  const [triageError, setTriageError] = useState("");
  const [isRunningTriage, setIsRunningTriage] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const fetchTicketAndLogs = useCallback(async () => {
    if (!id) {
      throw new Error("Ticket ID is missing.");
    }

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
      throw new Error(ticketResult.error.message);
    }

    if (logsResult.error) {
      throw new Error(logsResult.error.message);
    }

    if (!ticketResult.data) {
      setTicket(null);
      setAiLogs([]);
      setNotFound(true);
      return;
    }

    setTicket(ticketResult.data as Ticket);
    setAiLogs((logsResult.data ?? []) as AiLog[]);
    setNotFound(false);
  }, [id]);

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
      .order("created_at", { ascending: true });

    if (fetchError) {
      setCommentsError(fetchError.message);
    } else {
      setComments((data ?? []) as unknown as CommentWithAgent[]);
    }

    setCommentsLoading(false);
  }, [id]);

  useEffect(() => {
    async function loadTicket() {
      setLoading(true);
      setError("");
      setNotFound(false);
      setTicket(null);
      setAiLogs([]);
      setComments([]);

      try {
        await Promise.all([
          fetchTicketAndLogs(),
          loadComments(),
        ]);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load ticket."
        );
      } finally {
        setLoading(false);
      }
    }

    loadTicket();
  }, [fetchTicketAndLogs, loadComments]);

  async function runTriage() {
    if (!id || isRunningTriage) {
      return;
    }

    setIsRunningTriage(true);
    setTriageError("");

    try {
      const { error: invokeError } =
        await supabase.functions.invoke("triage-ticket", {
          body: { ticketId: id },
        });

      if (invokeError) {
        throw invokeError;
      }

      await fetchTicketAndLogs();
    } catch (err) {
      setTriageError(
        err instanceof Error
          ? err.message
          : "Unable to run AI triage. Please try again."
      );
    } finally {
      setIsRunningTriage(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ticket Details"
        subtitle="View individual customer support tickets."
      />

      <Link
        to="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-medium text-blue-400 transition-colors hover:text-blue-300"
      >
        <span aria-hidden="true">←</span>
        Back to Dashboard
      </Link>

      {loading && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-700 bg-slate-900 p-12">
          <div
            className="h-8 w-8 animate-spin rounded-full border-4 border-slate-600 border-t-blue-500"
            role="status"
            aria-label="Loading ticket"
          />
          <p className="mt-4 text-sm text-slate-400">
            Loading ticket...
          </p>
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 p-6"
        >
          <h2 className="font-semibold text-red-300">
            Unable to load ticket
          </h2>
          <p className="mt-2 text-sm text-red-200">{error}</p>
          <Link
            to="/dashboard"
            className="mt-4 inline-block text-sm font-medium text-blue-400 hover:text-blue-300"
          >
            Return to Dashboard
          </Link>
        </div>
      )}

      {!loading && !error && notFound && (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-8 text-center">
          <h2 className="text-lg font-semibold text-white">
            Ticket not found
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            This ticket may have been removed.
          </p>
          <Link
            to="/dashboard"
            className="mt-5 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500"
          >
            Back to Dashboard
          </Link>
        </div>
      )}

      {!loading && !error && !notFound && ticket && (
        <div className="space-y-6">
          {/* Ticket header */}
          <section className="rounded-xl border border-slate-700 bg-slate-900 p-6">
            <div className="flex flex-col gap-4">
              <h1 className="break-words text-2xl font-bold text-white">
                {ticket.subject}
              </h1>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    CATEGORY_COLORS[ticket.category]
                  }`}
                >
                  {ticket.category}
                </span>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    PRIORITY_COLORS[ticket.priority]
                  }`}
                >
                  {ticket.priority}
                </span>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    STATUS_COLORS[ticket.status]
                  }`}
                >
                  {ticket.status.replace("_", " ")}
                </span>
              </div>

              <div className="border-t border-slate-700 pt-4 text-xs text-slate-400">
                <span>
                  Created on{" "}
                  {new Date(ticket.created_at).toLocaleString()}
                </span>
                <span className="mx-2">·</span>
                <span>{formatRelativeTime(ticket.created_at)}</span>
              </div>
            </div>
          </section>

          {/* AI reasoning panel */}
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

            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium uppercase text-slate-500">
                  Customer Name
                </p>
                <p className="mt-1 text-sm text-slate-200">
                  {ticket.customer_name}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium uppercase text-slate-500">
                  Email Address
                </p>
                <a
                  href={`mailto:${ticket.customer_email}`}
                  className="mt-1 inline-block text-sm text-blue-400 hover:text-blue-300 hover:underline"
                >
                  {ticket.customer_email}
                </a>
              </div>
            </div>

            <p className="mt-5 border-t border-slate-700 pt-4 text-xs text-slate-500">
              Customer replies and support conversations are handled
              through the ticket comment thread, not direct email.
            </p>
          </section>

          {/* Ticket description */}
          <section className="rounded-xl border border-slate-700 bg-slate-900 p-6">
            <h2 className="mb-4 text-lg font-semibold text-white">
              Ticket Description
            </h2>

            <div className="max-h-96 overflow-y-auto rounded-lg border border-slate-700 bg-slate-800/60 p-5">
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-300">
                {ticket.description}
              </p>
            </div>
          </section>

          {/* Comment thread */}
          <CommentThread
            ticketId={ticket.id}
            comments={comments}
            agent={agent}
            loading={commentsLoading}
            error={commentsError}
            onCommentAdded={loadComments}
          />
        </div>
      )}
    </div>
  );
}

export default TicketDetail;
