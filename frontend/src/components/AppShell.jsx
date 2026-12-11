import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../supabase";
import { button } from "../lib/ui";

// Simple 24px line icons, drawn to share one stroke weight
const icons = {
  home: <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />,
  messages: <path d="M5 6h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3v-3H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z" />,
  notifications: <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4" />,
  saved: <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z" />,
  profile: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20a7 7 0 0 1 14 0" />,
  settings: <path d="M4 7h9m4 0h3M4 17h3m4 0h9M15 5v4M9 15v4" />,
  new: <path d="M12 5v14M5 12h14" />,
};

function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]">
      {icons[name]}
    </svg>
  );
}

// Only Home exists so far; the rest are routed once their pages are built

// Home and Profile exist so far; the rest are routed once their pages are built
const NAV = [
  { key: "home", label: "Home", to: "/homepage" },
  { key: "new", label: "New post", to: "/new" },
  { key: "messages", label: "Messages" },
  { key: "notifications", label: "Notifications" },
  { key: "saved", label: "Saved" },
  { key: "profile", label: "Profile", to: "/profile" },
  { key: "settings", label: "Settings" },
];

// Signed-in app frame: tomato rail on desktop, top bar + bottom tabs on mobile
function AppShell({ current, children }) {
  const [signedIn, setSignedIn] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  return (
    <div className="min-h-screen bg-tomato font-sans text-ink md:flex">
      {/* Rail on desktop; on mobile it splits into a top bar and a bottom tab bar */}
      <header className="sticky top-0 z-20 bg-tomato text-cream md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:px-6 md:py-8">
        <div className="flex items-center justify-between px-5 py-3 md:block md:p-0">
          <Link
            to="/homepage"
            className="rounded-md font-display text-2xl leading-none focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-cream md:block md:text-[2.125rem] md:leading-[1.05]"
          >
            Taste<br className="hidden md:block" />Budd&rsquo;s
          </Link>
          {!signedIn && (
            <Link to="/login" className="rounded-full bg-cream px-4 py-1.5 text-sm font-semibold text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cream md:hidden">
              Log in
            </Link>
          )}
        </div>

        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-black/10 bg-tomato md:static md:mt-12 md:border-0 md:bg-transparent"
        >
          <ul className="flex justify-around md:flex-col md:gap-1">
            {NAV.map((item) => (
              <li key={item.key}>
                {item.to ? (
                  <Link
                    to={item.to}
                    aria-current={item.key === current ? "page" : undefined}
                    className="flex flex-col items-center gap-0.5 px-3 py-2 text-[0.6875rem] font-semibold focus-visible:outline-3 focus-visible:outline-cream md:-mx-3 md:flex-row md:gap-3 md:rounded-full md:px-3 md:text-base md:hover:bg-black/10 aria-[current=page]:md:bg-cream aria-[current=page]:md:text-ink"
                  >
                    <Icon name={item.key} />
                    <span className="max-sm:sr-only">{item.label}</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled
                    title={`${item.label} is coming soon`}
                    className="flex w-full flex-col items-center gap-0.5 px-3 py-2 text-[0.6875rem] font-medium opacity-75 md:-mx-3 md:flex-row md:gap-3 md:px-3 md:text-base"
                  >
                    <Icon name={item.key} />
                    <span className="max-sm:sr-only">{item.label}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </nav>

        {!signedIn && (
          <div className="mt-auto hidden md:block">
            <p className="text-sm leading-snug">Log in to like and save posts.</p>
            <Link
              to="/login"
              className={`${button.inverse} mt-3`}
            >
              Log in
            </Link>
          </div>
        )}
      </header>

      {/* Pages render a BandPage here: tomato band, then the cream sheet */}
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}

export default AppShell;
