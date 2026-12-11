import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../supabase";
import AuthLayout from "../components/AuthLayout";
import { button, errorText, field, fieldError, hint, link, title } from "../lib/ui";
import { authDebug } from "../lib/authDebug";

const MIN_PASSWORD = 6; // Supabase Auth's default minimum

function signupErrorText(error) {
  const msg = error.message ?? "";
  if (/already registered|already exists/i.test(msg)) return "already";
  // Supabase cancels the signup when the confirmation email fails to send
  if (/sending.*email|email.*send/i.test(msg))
    return "Your account wasn't created because the confirmation email couldn't be sent. Try again in a few minutes.";
  if (/rate limit|too many/i.test(msg))
    return "Too many confirmation emails have been sent recently. Wait an hour, then try again.";
  if (/weak|password should|password must/i.test(msg)) return `Choose a stronger password: at least ${MIN_PASSWORD} characters.`;
  if (/invalid.*email|email.*invalid/i.test(msg)) return "Enter a valid email address.";
  // no HTTP status means the request never reached Supabase
  if (!error.status) return "Couldn't reach the server. Check your connection and try again.";
  return "Couldn't create your account. Try again in a few minutes.";
}

function Signup() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState(""); // set once the confirmation email is out
  const [resendNote, setResendNote] = useState("");

  function validate() {
    const next = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "Enter a valid email address.";
    if (!username.trim().replace(/^@/, "")) next.username = "Choose a username.";
    else if (/\s/.test(username.trim())) next.username = "Usernames can't contain spaces.";
    if (password.length < MIN_PASSWORD) next.password = `Use at least ${MIN_PASSWORD} characters.`;
    return next;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    const firstInvalid = ["email", "username", "password"].find((k) => found[k]);
    if (firstInvalid) return document.getElementById(firstInvalid)?.focus();

    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        // Login turns this into the profile once the email is confirmed
        data: { username: username.trim().replace(/^@/, "") },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    setBusy(false);

    authDebug("signUp result", {
      sentTo: email.trim(),
      redirectTo: `${window.location.origin}/login`,
      error: error?.message ?? null,
      errorStatus: error?.status ?? null,
      // with confirmation on there's no session until the link is clicked
      sessionCreated: Boolean(data?.session),
      confirmationSentAt: data?.user?.confirmation_sent_at ?? null,
      // Supabase hides "already registered": it returns a user with no
      // identities and sends no email at all
      existingAccountNoEmailSent: data?.user?.identities?.length === 0,
    });

    if (error) {
      const text = signupErrorText(error);
      setErrors(text === "already" ? { form: "already" } : { form: text });
      return;
    }
    // With email confirmation off there's a session already; login finishes the profile
    if (data.session) return navigate("/login");
    setSentTo(email.trim());
  }

  async function resend() {
    setResendNote("Sending…");
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: sentTo,
      options: { emailRedirectTo: `${window.location.origin}/login` },
    });
    authDebug("resend result", {
      sentTo,
      redirectTo: `${window.location.origin}/login`,
      error: error?.message ?? null,
    });
    setResendNote(error ? "Couldn't resend. Wait a minute, then try again." : "Sent. Check your inbox again.");
  }

  if (sentTo) {
    return (
      <AuthLayout>
        <h1 className={title}>Check your email</h1>
        <p className="mt-3 text-lg leading-relaxed">
          We sent a confirmation link to <strong className="break-all">{sentTo}</strong>. Open it to
          finish setting up your account, then you&rsquo;ll land in your feed.
        </p>
        <p className="mt-6 leading-relaxed opacity-80">
          Not there after a few minutes? Check your spam folder. If you already have an account with
          this email, no new email is sent:{" "}
          <Link to="/login" className={link}>log in instead</Link>.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={resend}
            disabled={resendNote === "Sending…"}
            className={button.secondary}
          >
            Resend email
          </button>
          {resendNote && <p role="status" className="font-semibold">{resendNote}</p>}
        </div>
        <p className="mt-8">
          Wrong address?{" "}
          <button
            type="button"
            onClick={() => { setSentTo(""); setResendNote(""); }}
            className={link}
          >
            Sign up again
          </button>
        </p>
      </AuthLayout>
    );
  }

  const describe = (key, hint) =>
    [errors[key] && `${key}-error`, hint].filter(Boolean).join(" ") || undefined;

  return (
    <AuthLayout>
      <h1 className={title}>Create an account</h1>
      <p className="mt-2 leading-relaxed opacity-80">Share what you cook and find people who crave the same things.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 grid gap-5">
        <div className="grid gap-2">
          <label htmlFor="email" className="font-semibold">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={describe("email")}
            className={field}
          />
          {errors.email && <p id="email-error" className={fieldError}>{errors.email}</p>}
        </div>

        <div className="grid gap-2">
          <label htmlFor="username" className="font-semibold">Username</label>
          <div className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 opacity-60">@</span>
            <input
              id="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-invalid={Boolean(errors.username)}
              aria-describedby={describe("username", "username-hint")}
              className={`${field} pl-9`}
            />
          </div>
          <p id="username-hint" className={hint}>The name people see on your posts.</p>
          {errors.username && <p id="username-error" className={fieldError}>{errors.username}</p>}
        </div>

        <div className="grid gap-2">
          <label htmlFor="password" className="font-semibold">Password</label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={describe("password", "password-hint")}
              className={`${field} pr-20`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-sm font-semibold underline decoration-2 underline-offset-4 focus-visible:outline-2 focus-visible:outline-ink"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <p id="password-hint" className={hint}>At least {MIN_PASSWORD} characters.</p>
          {errors.password && <p id="password-error" className={fieldError}>{errors.password}</p>}
        </div>

        {errors.form && (
          <p role="alert" className={errorText}>
            {errors.form === "already" ? (
              <>
                An account with this email already exists.{" "}
                <Link to="/login" className="underline decoration-2 underline-offset-4">Log in instead</Link>
              </>
            ) : (
              errors.form
            )}
          </p>
        )}

        <button type="submit" disabled={busy} className={`${button.primary} w-full py-3!`}>
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-8">
        Already have an account?{" "}
        <Link to="/login" className={link}>
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}

export default Signup;
