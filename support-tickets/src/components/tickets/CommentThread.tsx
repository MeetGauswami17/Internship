
import { useState } from "react";
import supabase from "../../lib/supabaseClient";
import { useAuth } from "../../context/AuthContext";
import type { TicketComment } from "../../types/database";

export type CommentWithAgent = TicketComment & {
  agents: { name: string } | null;
};

interface CommentThreadProps {
  ticketId: string;
  comments: CommentWithAgent[];
  loading: boolean;
  error: string;
  onCommentAdded: () => Promise<void>;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function CommentThread({
  ticketId,
  comments,
  loading,
  error,
  onCommentAdded,
}: CommentThreadProps) {
  const { agent } = useAuth();

  const [draft, setDraft] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const trimmedComment = draft.trim();

    // Reject empty and whitespace-only comments.
    if (!trimmedComment) {
      setSubmitError("Please enter a comment before submitting.");
      return;
    }

    // Require a signed-in agent and prevent duplicate submissions.
    if (!agent || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");

    try {
      const { error: insertError } = await supabase
        .from("ticket_comments")
        .insert({
          ticket_id: ticketId,
          agent_id: agent.id,
          comment: trimmedComment,
        });

      if (insertError) {
        setSubmitError(insertError.message);
        return;
      }

      // Clear the draft only after the database insert succeeds.
      setDraft("");

      // Refresh comments using the shared loader from TicketDetail.
      await onCommentAdded();
    } catch {
      setSubmitError("Failed to add comment. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-6">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-white">
          Comments
        </h2>

        <p className="mt-1 text-xs text-slate-400">
          Ticket conversation and agent updates
        </p>
      </div>

      {loading ? (
        <p className="py-6 text-center text-sm text-slate-400">
          Loading comments...
        </p>
      ) : error ? (
        <p role="alert" className="py-4 text-sm text-red-300">
          {error}
        </p>
      ) : comments.length === 0 ? (
        <p className="rounded-lg border border-slate-700 bg-slate-800/50 p-5 text-center text-sm text-slate-400">
          No comments yet - be the first to respond.
        </p>
      ) : (
        <div className="space-y-5">
          {comments.map((comment) => {
            const authorName =
              comment.agents?.name ?? "Customer note";

            return (
              <article
                key={comment.id}
                className="flex gap-3"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-slate-200">
                  {comment.agents
                    ? getInitials(authorName)
                    : "C"}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="text-sm font-semibold text-slate-200">
                      {authorName}
                    </p>

                    <p className="text-xs text-slate-500">
                      {new Date(
                        comment.created_at
                      ).toLocaleString()}
                    </p>
                  </div>

                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-300">
                    {comment.comment}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {agent && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 border-t border-slate-700 pt-5"
        >
          <label
            htmlFor="ticket-comment"
            className="mb-2 block text-sm font-medium text-slate-200"
          >
            Add a comment
          </label>

          <textarea
            id="ticket-comment"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setSubmitError("");
            }}
            rows={4}
            placeholder="Write a professional ticket update..."
            disabled={isSubmitting}
            className="w-full resize-y rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />

          {submitError && (
            <p
              role="alert"
              className="mt-2 text-sm text-red-400"
            >
              {submitError}
            </p>
          )}

          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Adding..." : "Add comment"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
