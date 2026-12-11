// Dev-only logging for the signup → confirmation email → login flow.
// Vite strips the body in production builds (import.meta.env.DEV is false).
export function authDebug(step, details) {
  if (import.meta.env.DEV) console.debug(`[auth] ${step}`, details);
}
