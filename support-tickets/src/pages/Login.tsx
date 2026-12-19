import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import supabase from "../lib/supabaseClient";
import PageHeader from "../components/ui/PageHeader";
import { useAuth } from "../context/AuthContext";

type AuthMode = "signup" | "signin";

type FormState = {
  name: string;
  email: string;
  password: string;
};

type FormErrors = {
  name?: string;
  email?: string;
  password?: string;
};

type LoginLocationState = {
  from?: {
    pathname?: string;
  };
};

const initialForm: FormState = {
  name: "",
  email: "",
  password: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60";

const buttonClass =
  "flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60";

function Login() {
  const { session, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submittingRef = useRef(false);

  const requestedPath =
    (location.state as LoginLocationState | null)?.from?.pathname;

  const from =
    requestedPath &&
    (requestedPath === "/dashboard" ||
      requestedPath.startsWith("/ticket/"))
      ? requestedPath
      : "/dashboard";

  function setField(field: keyof FormState, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setErrorMessage("");
    setSuccessMessage("");
  }

  function changeMode(newMode: AuthMode) {
    if (submittingRef.current) return;

    setMode(newMode);
    setForm(initialForm);
    setErrors({});
    setErrorMessage("");
    setSuccessMessage("");
  }

  function validateForm(): FormErrors {
    const newErrors: FormErrors = {};

    if (mode === "signup" && form.name.trim().length < 2) {
      newErrors.name = "Name must be at least 2 characters.";
    }

    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (form.password.length < 8) {
      newErrors.password = "Password needs at least 8 characters.";
    }

    return newErrors;
  }

  function getAuthErrorMessage(error: {
    message: string;
    code?: string;
  }): string {
    const message = error.message.toLowerCase();

    if (
      error.code === "invalid_credentials" ||
      message.includes("invalid login credentials")
    ) {
      return "Invalid login credentials.";
    }

    if (
      error.code === "user_already_exists" ||
      message.includes("already registered") ||
      message.includes("already exists")
    ) {
      return "That email already has an account.";
    }

    if (
      error.code === "weak_password" ||
      message.includes("password should be")
    ) {
      return "Password needs at least 8 characters.";
    }

    return error.message;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (submittingRef.current) return;

    const validationErrors = validateForm();

    setErrors(validationErrors);
    setErrorMessage("");
    setSuccessMessage("");

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    if (!navigator.onLine) {
      setErrorMessage(
        "You are offline. Please reconnect to the internet and try again."
      );
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    const email = form.email.trim().toLowerCase();

    try {
      if (mode === "signup") {
        const { data, error: authError } =
          await supabase.auth.signUp({
            email,
            password: form.password,
          });

        if (authError) {
          throw authError;
        }

        if (!data.user) {
          throw new Error(
            "Account creation failed. Please try again."
          );
        }

        const { error: profileError } = await supabase
          .from("agents")
          .insert({
            id: data.user.id,
            name: form.name.trim(),
            email,
            role: "agent",
          });

        if (profileError) {
          throw profileError;
        }

        if (data.session) {
          setForm(initialForm);
          navigate(from, { replace: true });
        } else {
          setSuccessMessage(
            "Account created. Check your email to confirm your account before signing in."
          );

          setForm((previous) => ({
            ...previous,
            name: "",
            password: "",
          }));
        }
      } else {
        const { error: authError } =
          await supabase.auth.signInWithPassword({
            email,
            password: form.password,
          });

        if (authError) {
          throw authError;
        }

        setForm(initialForm);
        navigate(from, { replace: true });
      }
    } catch (error) {
      console.error("Authentication error:", error);

      if (
        error &&
        typeof error === "object" &&
        "message" in error &&
        typeof error.message === "string"
      ) {
        setErrorMessage(
          getAuthErrorMessage({
            message: error.message,
            code:
              "code" in error && typeof error.code === "string"
                ? error.code
                : undefined,
          })
        );
      } else {
        setErrorMessage(
          "Something went wrong. Please try again."
        );
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const passwordIsTooShort =
    form.password.length > 0 && form.password.length < 8;

  if (loading || isSubmitting && session) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[50vh] items-center justify-center"
      >
        <div className="flex flex-col items-center gap-3">
          <div
            aria-hidden="true"
            className="h-8 w-8 animate-spin rounded-full border-4 border-slate-600 border-t-indigo-500"
          />

          <p className="text-sm text-slate-400">
            Checking authentication...
          </p>
        </div>
      </div>
    );
  }

  if (session) {
    return <Navigate to={from} replace />;
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Agent Login"
        subtitle="Sign in to TicketDesk or create a new agent account."
      />

      <section className="mx-auto max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-lg sm:p-8">
        <div
          aria-label="Authentication mode"
          className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-800 p-1"
        >
          <button
            type="button"
            onClick={() => changeMode("signin")}
            disabled={isSubmitting}
            aria-pressed={mode === "signin"}
            className={`rounded-md px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-60 ${
              mode === "signin"
                ? "bg-indigo-600 text-white shadow"
                : "text-slate-300 hover:bg-slate-700 hover:text-white"
            }`}
          >
            Sign In
          </button>

          <button
            type="button"
            onClick={() => changeMode("signup")}
            disabled={isSubmitting}
            aria-pressed={mode === "signup"}
            className={`rounded-md px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-60 ${
              mode === "signup"
                ? "bg-indigo-600 text-white shadow"
                : "text-slate-300 hover:bg-slate-700 hover:text-white"
            }`}
          >
            Sign Up
          </button>
        </div>

        <h2 className="mb-2 text-2xl font-semibold text-white">
          {mode === "signup" ? "Create an account" : "Sign in"}
        </h2>

        <p className="mb-6 text-sm leading-6 text-slate-400">
          {mode === "signup"
            ? "Create your support agent account."
            : "Enter your credentials to access your account."}
        </p>

        <form
          onSubmit={handleSubmit}
          className="space-y-5"
          noValidate
          aria-busy={isSubmitting}
        >
          {mode === "signup" && (
            <div>
              <label
                htmlFor="agent-name"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Full Name
              </label>

              <input
                id="agent-name"
                type="text"
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="Enter your full name"
                autoComplete="name"
                disabled={isSubmitting}
                required
                className={inputClass}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "name-error" : undefined}
              />

              {errors.name && (
                <p
                  id="name-error"
                  className="mt-1 text-sm text-red-400"
                >
                  {errors.name}
                </p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="agent-email"
              className="mb-2 block text-sm font-medium text-slate-300"
            >
              Email Address
            </label>

            <input
              id="agent-email"
              type="email"
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              placeholder="Enter your email"
              autoComplete="email"
              disabled={isSubmitting}
              required
              className={inputClass}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "email-error" : undefined}
            />

            {errors.email && (
              <p
                id="email-error"
                className="mt-1 text-sm text-red-400"
              >
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="agent-password"
              className="mb-2 block text-sm font-medium text-slate-300"
            >
              Password
            </label>

            <input
              id="agent-password"
              type="password"
              value={form.password}
              onChange={(e) => setField("password", e.target.value)}
              placeholder="Enter your password"
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              disabled={isSubmitting}
              required
              className={inputClass}
              aria-invalid={Boolean(errors.password) || passwordIsTooShort}
              aria-describedby={
                errors.password
                  ? "password-hint password-error"
                  : "password-hint"
              }
            />

            <p
              id="password-hint"
              className={`mt-1 text-sm ${
                passwordIsTooShort
                  ? "text-red-400"
                  : "text-slate-400"
              }`}
            >
              Password must contain at least 8 characters.
            </p>

            {errors.password && (
              <p
                id="password-error"
                className="mt-1 text-sm text-red-400"
              >
                {errors.password}
              </p>
            )}
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400"
            >
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-400"
            >
              {successMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={buttonClass}
          >
            {isSubmitting ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                />

                {mode === "signup"
                  ? "Creating account..."
                  : "Signing in..."}
              </>
            ) : mode === "signup" ? (
              "Create Account"
            ) : (
              "Sign In"
            )}
          </button>
        </form>
      </section>
    </div>
  );
}

export default Login;