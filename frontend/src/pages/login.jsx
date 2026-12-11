import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../supabase";
import AuthLayout from "../components/AuthLayout";
import { button, errorText, field, link, title } from "../lib/ui";
import { authDebug } from "../lib/authDebug";

// Supabase's error messages, said the way a person would want to hear them
function loginErrorText(error) {
  const msg = error.message ?? "";
  if (/invalid login credentials/i.test(msg)) return "That email and password don't match. Check both and try again.";
  if (/email not confirmed/i.test(msg)) return "Confirm your email first. Open the link we sent to your inbox, then log in.";
  if (/rate limit|too many/i.test(msg)) return "Too many tries. Wait a minute, then log in again.";
  return "Couldn't log in. Check your connection and try again.";
}

async function createProfile(token, username) {
  return fetch("/api/users", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ username }),
  });
}

function Login() {
  const navigate = useNavigate();
  const [step, setStep] = useState("login"); // login | username
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // A confirmed account may not have a profile yet (email confirmation means
  // signup can't create one). Make it from the signup username, or ask for one.
  async function finishSignIn(s) {
    const res = await fetch(`/api/users/${s.user.id}`);
    if (res.ok) return navigate("/homepage");
    if (res.status !== 404) throw new Error("profile lookup failed");

    const saved = s.user.user_metadata?.username;
    let taken = false;
    if (saved) {
      const created = await createProfile(s.access_token, saved);
      if (created.ok) return navigate("/homepage");
      // 409 means "profile exists" or "username taken"; recheck which
      if (created.status === 409) {
        const again = await fetch(`/api/users/${s.user.id}`);
        if (again.ok) return navigate("/homepage");
        taken = true;
      }
    }
    setSession(s);
    setUsername(saved ?? "");
    if (taken) setError(`@${saved} is taken. Pick another username.`);
    setStep("username");
  }

  // Already signed in (or just clicked the confirmation link): skip the form
  useEffect(() => {
    // A confirmation link lands here with tokens (or an error) in the URL
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    if (hash.size || query.size) {
      authDebug("arrived from email link", {
        type: hash.get("type") ?? query.get("type"),
        hasTokens: hash.has("access_token") || query.has("code"),
        error: hash.get("error_description") ?? query.get("error_description"),
      });
    }
    supabase.auth.getSession().then(({ data }) => {
      authDebug("session on load", {
        signedIn: Boolean(data.session),
        email: data.session?.user.email ?? null,
        emailConfirmedAt: data.session?.user.email_confirmed_at ?? null,
        savedUsername: data.session?.user.user_metadata?.username ?? null,
      });
      if (data.session) finishSignIn(data.session).catch(() => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on load
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) {
      setError(loginErrorText(authError));
      setBusy(false);
      return;
    }
    try {
      await finishSignIn(data.session);
    } catch {
      setError("You're logged in, but your profile didn't load. Try again in a moment.");
    }
    setBusy(false);
  }

  async function handleUsername(e) {
    e.preventDefault();
    setError("");
    const name = username.trim().replace(/^@/, "");
    if (!name) {
      setError("Enter a username.");
      return;
    }
    setBusy(true);
    const res = await createProfile(session.access_token, name).catch(() => null);
    setBusy(false);
    if (res?.ok) return navigate("/homepage");
    if (res?.status === 409) setError(`@${name} is taken. Pick another username.`);
    else setError("Couldn't save your username. Try again.");
  }

  if (step === "username") {
    return (
      <AuthLayout>
        <h1 className={title}>Pick a username</h1>
        <p className="mt-2 leading-relaxed opacity-80">This is the name people see on your posts.</p>
        <form onSubmit={handleUsername} noValidate className="mt-8 grid gap-5">
          <label className="grid gap-2 font-semibold">
            Username
            <span className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-normal opacity-60">@</span>
              <input
                type="text"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "auth-error" : undefined}
                className={`${field} pl-9`}
              />
            </span>
          </label>
          {error && <p id="auth-error" role="alert" className={errorText}>{error}</p>}
          <button type="submit" disabled={busy} className={`${button.primary} w-full py-3!`}>
            {busy ? "Saving…" : "Save username"}
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1 className={title}>Log in</h1>
      <p className="mt-2 leading-relaxed opacity-80">Pick up where you left off in your feed.</p>

      <form onSubmit={handleLogin} className="mt-8 grid gap-5">
        <label className="grid gap-2 font-semibold">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "auth-error" : undefined}
            className={field}
          />
        </label>

        <div className="grid gap-2">
          <label htmlFor="password" className="font-semibold">Password</label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "auth-error" : undefined}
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
        </div>

        {error && <p id="auth-error" role="alert" className={errorText}>{error}</p>}

        <button type="submit" disabled={busy} className={`${button.primary} w-full py-3!`}>
          {busy ? "Logging in…" : "Log in"}
        </button>
      </form>

      <p className="mt-8">
        New to TasteBudd&rsquo;s?{" "}
        <Link to="/signup" className={link}>
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}

export default Login;
