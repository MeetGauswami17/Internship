import { useRef, useState } from "react";
import type { FormEvent } from "react";
import supabase from "../lib/supabaseClient";
import { triageTicket } from "../lib/triage";

type FormState = {
  name: string;
  email: string;
  subject: string;
  description: string;
};

type FormErrors = {
  name?: string;
  email?: string;
  subject?: string;
  description?: string;
};

type SubmittedTicket = {
  id: string;
  subject: string;
  category: string;
  priority: string;
  triageFailed: boolean;
};

const initialForm: FormState = {
  name: "",
  email: "",
  subject: "",
  description: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white placeholder:text-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 disabled:opacity-60";

const buttonClass =
  "w-full rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60";

function Home() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] =
    useState<SubmittedTicket | null>(null);

  const submittingRef = useRef(false);

  function setField(field: keyof FormState, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setSubmitError("");
  }

  function validateForm(): FormErrors {
    const newErrors: FormErrors = {};

    if (form.name.trim().length < 2) {
      newErrors.name = "Name must be at least 2 characters.";
    }

    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (form.subject.trim().length < 5) {
      newErrors.subject = "Subject must be at least 5 characters.";
    }

    if (form.description.trim().length < 30) {
      newErrors.description =
        "Description must be at least 30 characters.";
    }

    return newErrors;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (submittingRef.current) return;

    const validationErrors = validateForm();
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    if (!navigator.onLine) {
      setSubmitError(
        "You are offline. Please reconnect to the internet and try again."
      );
      return;
    }

    submittingRef.current = true;
    setIsSaving(true);
    setSubmitError("");

    try {
      // Step 1: Save the ticket.
      const { data: ticket, error: ticketError } = await supabase
        .from("tickets")
        .insert({
          customer_name: form.name.trim(),
          customer_email: form.email.trim().toLowerCase(),
          subject: form.subject.trim(),
          description: form.description.trim(),
          category: "other",
          priority: "medium",
          status: "open",
        })
        .select("id, subject")
        .single();

      if (ticketError || !ticket) {
        console.error("Ticket insert failed:", ticketError);

        setSubmitError(
          "We couldn't confirm your ticket submission. Please check your connection before trying again."
        );

        return;
      }

      // Step 2: Run AI triage.
      let triageFailed = false;

      try {
        await triageTicket(ticket.id);
      } catch (error) {
        console.error("AI triage failed, ticket saved:", error);
        triageFailed = true;
      }

      // Step 3: Fetch the latest triage decision.
      let category = "other";
      let priority = "medium";

      if (!triageFailed) {
        try {
          const { data: updatedTicket, error: fetchError } =
            await supabase
              .from("tickets")
              .select("category, priority")
              .eq("id", ticket.id)
              .single();

          if (fetchError || !updatedTicket) {
            console.error("Could not fetch triage decision:", fetchError);
            triageFailed = true;
          } else {
            category = updatedTicket.category;
            priority = updatedTicket.priority;
          }
        } catch (error) {
          console.error("Could not fetch triage decision:", error);
          triageFailed = true;
        }
      }

      // Step 4: Show confirmation.
      setSubmitted({
        id: ticket.id,
        subject: ticket.subject,
        category,
        priority,
        triageFailed,
      });

      setForm(initialForm);
      setErrors({});
    } catch (error) {
      console.error("Submission failed:", error);

      setSubmitError(
        "We couldn't confirm your ticket submission. Please check your connection before trying again."
      );
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  }

  function handleNewTicket() {
    setForm(initialForm);
    setErrors({});
    setSubmitError("");
    setSubmitted(null);
  }

  return (
    <div className="space-y-8 sm:space-y-12">
      {/* Hero Section */}
      <section className="py-6 text-center sm:py-12">
        <p className="mb-3 text-sm font-semibold tracking-wide text-indigo-400">
          TicketDesk Support
        </p>

        <h1 className="text-3xl font-bold text-white sm:text-4xl">
          How can we help you?
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-400 sm:text-base">
          Submit a support ticket and our team will get back to you.
        </p>
      </section>

      {submitted ? (
        /* Success Confirmation */
        <section
          aria-live="polite"
          className="mx-auto max-w-xl rounded-xl border border-slate-700 bg-slate-900 p-5 text-center shadow-lg sm:p-8"
        >
          <div
            aria-hidden="true"
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-500/10 text-3xl text-green-400"
          >
            ✓
          </div>

          <h2 className="text-2xl font-semibold text-white">
            Ticket submitted successfully!
          </h2>

          <p className="mt-3 break-words text-lg font-medium text-slate-200">
            {submitted.subject}
          </p>

          {submitted.triageFailed ? (
            <div className="mt-5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
              <p className="font-semibold text-amber-400">
                AI triage pending
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-300">
                Your ticket has been saved successfully, but AI
                triage could not be completed. Your ticket is
                available for the support team to review.
              </p>
            </div>
          ) : (
            <div className="mt-5 rounded-lg border border-slate-700 bg-slate-800 p-4">
              <p className="text-sm text-slate-300">
                Our AI read your ticket:
              </p>

              <p className="mt-2 text-lg font-semibold capitalize text-white">
                {submitted.category} - {submitted.priority} priority
              </p>

              <span
                className={`mt-3 inline-block rounded-full px-4 py-1 text-sm font-semibold capitalize ${
                  submitted.priority === "urgent"
                    ? "bg-red-500/20 text-red-400"
                    : submitted.priority === "high"
                    ? "bg-orange-500/20 text-orange-400"
                    : submitted.priority === "medium"
                    ? "bg-yellow-500/20 text-yellow-400"
                    : "bg-green-500/20 text-green-400"
                }`}
              >
                {submitted.priority} priority
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleNewTicket}
            className={`mt-6 ${buttonClass}`}
          >
            Submit another ticket
          </button>

          <p className="mt-4 break-all text-xs text-slate-400">
            Ticket ID: {submitted.id}
          </p>
        </section>
      ) : (
        /* Submit Ticket Form */
        <section className="mx-auto max-w-xl rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-lg sm:p-6">
          <h2 className="mb-6 text-2xl font-semibold text-white">
            Submit a Ticket
          </h2>

          {submitError && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-400"
            >
              {submitError}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-5"
            aria-busy={isSaving}
            noValidate
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="customer-name"
                  className="mb-2 block text-sm text-slate-300"
                >
                  Customer Name
                </label>

                <input
                  id="customer-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setField("name", e.target.value)}
                  placeholder="Enter your name"
                  autoComplete="name"
                  disabled={isSaving}
                  required
                  className={inputClass}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "name-error" : undefined}
                />

                {errors.name && (
                  <p id="name-error" className="mt-1 text-sm text-red-400">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="customer-email"
                  className="mb-2 block text-sm text-slate-300"
                >
                  Customer Email
                </label>

                <input
                  id="customer-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setField("email", e.target.value)}
                  placeholder="Enter your email"
                  autoComplete="email"
                  disabled={isSaving}
                  required
                  className={inputClass}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "email-error" : undefined}
                />

                {errors.email && (
                  <p id="email-error" className="mt-1 text-sm text-red-400">
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="ticket-subject"
                className="mb-2 block text-sm text-slate-300"
              >
                Subject
              </label>

              <input
                id="ticket-subject"
                type="text"
                value={form.subject}
                onChange={(e) => setField("subject", e.target.value)}
                placeholder="What do you need help with?"
                disabled={isSaving}
                required
                className={inputClass}
                aria-invalid={Boolean(errors.subject)}
                aria-describedby={errors.subject ? "subject-error" : undefined}
              />

              {errors.subject && (
                <p id="subject-error" className="mt-1 text-sm text-red-400">
                  {errors.subject}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="ticket-description"
                className="mb-2 block text-sm text-slate-300"
              >
                Description
              </label>

              <textarea
                id="ticket-description"
                rows={6}
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Describe your issue in detail..."
                disabled={isSaving}
                required
                className={`${inputClass} resize-y`}
                aria-invalid={Boolean(errors.description)}
                aria-describedby="description-help description-error"
              />

              {errors.description && (
                <p
                  id="description-error"
                  className="mt-1 text-sm text-red-400"
                >
                  {errors.description}
                </p>
              )}

              <div
                id="description-help"
                className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-slate-400"
              >
                <span>
                  The more detail you give, the better the AI can triage.
                </span>

                <span>{form.description.length} characters</span>
              </div>

              {form.description.length > 5000 && (
                <p className="mt-2 text-sm text-amber-400">
                  Very long description - consider summarizing.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className={buttonClass}
            >
              {isSaving ? (
                <span className="flex items-center justify-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                  />
                  Submitting...
                </span>
              ) : (
                "Submit ticket"
              )}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

export default Home;