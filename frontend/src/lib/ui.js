// Shared Tailwind class sets, from the profile mockup, so every page uses the
// same headings, buttons, chips, fields, links and messages.

const focus = "focus-visible:outline-3 focus-visible:outline-offset-2";
const pill = `inline-block rounded-full border-2 px-6 py-2.5 text-center font-semibold transition-colors disabled:opacity-60 ${focus}`;

export const button = {
  // main action: Follow, Save changes, Log in, Try again
  primary: `${pill} border-basil bg-basil text-cream hover:border-basil-dark hover:bg-basil-dark focus-visible:outline-ink`,
  // the "on" state of a primary toggle: Following
  primaryOn: `${pill} border-basil bg-transparent text-basil focus-visible:outline-ink`,
  // second action: Edit profile, Cancel, Load more
  secondary: `${pill} border-ink text-ink hover:bg-ink hover:text-cream focus-visible:outline-basil`,
  // on the tomato band: Sign up, Log in
  inverse: `${pill} border-cream bg-cream text-ink focus-visible:outline-cream`,
  inverseOutline: `${pill} border-cream text-cream hover:bg-black/10 focus-visible:outline-cream`,
};

// Filter chips (Everything / Recipes / Under 30 minutes). Pass whether it's on.
export const chip = (on) =>
  `rounded-full px-4 py-1.5 text-sm font-semibold ${focus} focus-visible:outline-basil ${
    on ? "bg-ink text-cream" : "bg-crust text-ink hover:bg-[#dedab0]"
  }`;

// Big cream title on the tomato band. Size it per page.
export const bandTitle = "font-display leading-[1.05] text-cream [overflow-wrap:anywhere]";
// Title for forms and smaller steps: log in, edit profile, not found
export const title = "font-display text-4xl leading-tight text-ink";
// Heading for a section within a page: Dishes, Recently posted
export const sectionTitle = "font-display text-3xl text-ink";

// Crust panel for empty states and words-only posts
export const panel = "rounded-[1.75rem] bg-crust px-7 py-8 text-ink";

export const field =
  "w-full rounded-2xl border-2 border-ink/25 bg-white/60 px-4 py-3 font-normal text-ink placeholder:text-ink/45 focus:border-ink focus:outline-none aria-invalid:border-tomato-deep";

export const errorText = "font-semibold text-tomato-deep";
export const fieldError = "text-sm font-semibold text-tomato-deep";
export const hint = "text-sm text-ink/70";
export const link = `font-semibold text-basil underline underline-offset-4 ${focus} focus-visible:outline-basil`;
