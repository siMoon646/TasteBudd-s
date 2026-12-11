import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import FeedPost from "../components/FeedPost";
import cookies from "../assets/cookies.png";
import { button, sectionTitle } from "../lib/ui";

// Example post for the hero: one of each block a TasteBudd's post can be built from
const INGREDIENTS = [
  "1 cup browned butter",
  "1 cup brown sugar",
  "2 eggs",
  "2¼ cups flour",
  "1½ cups chocolate chips",
];
const STEPS = [
  "Brown the butter and let it cool for 10 minutes.",
  "Mix in the sugar and eggs, then fold in the flour and chips.",
  "Scoop onto a tray and bake at 350°F.",
];
const BAKE_SECONDS = 11 * 60;

function BlockLabel({ children }) {
  return <p className="mb-2 text-xs font-semibold text-ink/55">{children}</p>;
}

function CookTimer() {
  const [left, setLeft] = useState(BAKE_SECONDS);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const done = left === 0;

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="font-display text-4xl leading-none tabular-nums" aria-live="off">
          {mm}:{ss}
        </p>
        <p className="mt-1 text-sm opacity-70" role="status">
          {done ? "Done. Let them cool on the tray." : "Bake until the edges turn golden"}
        </p>
      </div>
      <div className="flex gap-2">
        {left !== BAKE_SECONDS && (
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setLeft(BAKE_SECONDS);
            }}
            className="rounded-full px-3 py-2 text-sm font-semibold underline decoration-2 underline-offset-4 focus-visible:outline-2 focus-visible:outline-ink"
          >
            Reset
          </button>
        )}
        {!done && (
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className={`${button.primary} min-w-20 px-4! text-sm`}
          >
            {running ? "Pause" : "Start"}
          </button>
        )}
      </div>
    </div>
  );
}

function ExamplePost() {
  const [checked, setChecked] = useState([]);
  const [liked, setLiked] = useState(false);
  const toggle = (i) =>
    setChecked((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]));

  // Each direct child is a block; they stack in one after another on first load
  return (
    <article
      aria-label="Example post: brown butter cookies by @emily"
      className="landing-stack w-full max-w-md rounded-[1.75rem] bg-cream p-5 text-ink sm:p-6"
    >
      <header className="flex items-baseline justify-between">
        <p>
          <span className="font-semibold">@emily</span> <span className="text-ink/60">2h</span>
        </p>
        <p className="text-sm text-ink/60">Example post</p>
      </header>

      {/* Photo, tags and counts: the same tile as the feed and profiles */}
      <div className="mt-3">
        <img src={cookies} alt="A tray of chocolate chip cookies" className="aspect-[4/3] w-full rounded-[1.75rem] bg-crust object-cover" />
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="In this post">
          {[`${INGREDIENTS.length} ingredients`, `${STEPS.length} steps`, "11 min"].map((t) => (
            <li key={t} className="rounded-full border border-basil/40 px-2.5 py-0.5 text-xs font-medium text-basil">{t}</li>
          ))}
        </ul>
        <div className="mt-2.5 flex gap-4 text-sm text-ink/70">
          <button
            type="button"
            onClick={() => setLiked((l) => !l)}
            aria-pressed={liked}
            aria-label={`${liked ? "Unlike" : "Like"} example post, ${liked ? 49 : 48} likes`}
            className={`-mx-1 inline-flex items-center gap-1.5 rounded-full px-1 hover:text-ink focus-visible:outline-3 focus-visible:outline-basil ${liked ? "text-tomato-deep" : ""}`}
          >
            <svg viewBox="0 0 20 20" className="size-4" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
              <path d="M10 16.5s-6-3.6-6-8A3.4 3.4 0 0 1 10 6a3.4 3.4 0 0 1 6 2.5c0 4.4-6 8-6 8Z" />
            </svg>
            {liked ? 49 : 48}
          </button>
          <span className="inline-flex items-center gap-1.5" aria-label="6 comments">
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
              <path d="M4 5.5h12v8H8l-4 3v-11Z" strokeLinejoin="round" />
            </svg>
            6
          </span>
        </div>
      </div>

      <p className="mt-4 font-display text-2xl leading-tight">Brown butter cookies</p>

      <div className="mt-5">
        <BlockLabel>Checklist</BlockLabel>
        <ul className="grid gap-1">
          {INGREDIENTS.map((item, i) => (
            <li key={item}>
              <label className="flex cursor-pointer items-center gap-3 py-0.5">
                <input
                  type="checkbox"
                  checked={checked.includes(i)}
                  onChange={() => toggle(i)}
                  className="size-5 shrink-0 accent-basil"
                />
                <span className={checked.includes(i) ? "line-through opacity-50" : ""}>{item}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5">
        <BlockLabel>Steps</BlockLabel>
        <ol className="grid list-decimal gap-1.5 pl-5 marker:font-semibold marker:text-basil">
          {STEPS.map((step) => (
            <li key={step} className="pl-1 leading-snug">{step}</li>
          ))}
        </ol>
      </div>

      <div className="mt-5 rounded-2xl bg-crust p-4">
        <BlockLabel>Timer</BlockLabel>
        <CookTimer />
      </div>
    </article>
  );
}

function LandingPage() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState(null); // null = loading or unavailable

  useEffect(() => {
    fetch("/api/feed?limit=8")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setPosts(data?.posts ?? []))
      .catch(() => setPosts([]));
  }, []);

  return (
    <div className="min-h-screen bg-tomato font-sans text-ink">
      <div className="bg-tomato text-cream">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 md:px-10 md:py-6">
          <Link to="/" className="rounded-md font-display text-2xl leading-none focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-cream">
            TasteBudd&rsquo;s
          </Link>
          <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
            <Link to="/login" className="rounded-full px-4 py-2 font-semibold hover:bg-black/10 focus-visible:outline-3 focus-visible:outline-cream">
              Log in
            </Link>
            <Link to="/signup" className={button.inverse}>
              Sign up
            </Link>
          </nav>
        </header>

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-8 pb-16 md:px-10 md:pt-12 md:pb-24 lg:grid-cols-[1fr_auto] lg:gap-16">
          <div className="max-w-xl">
            <h1 className="font-display text-[2.5rem] leading-[1.05] sm:text-[3.25rem] lg:text-[4rem]">
              Share food the way you actually cook it
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed">
              Build a post from the pieces you need: a photo, an ingredient checklist, the steps, a
              video and a cook timer. Then find people who crave what you crave.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/signup"
                className={`${button.inverse} px-6! py-3! text-lg`}
              >
                Create an account
              </Link>
              <Link
                to="/login"
                className={`${button.inverseOutline} px-6! py-3! text-lg`}
              >
                Log in
              </Link>
            </div>
            <p className="mt-6 text-sm opacity-90">Try the example post: tick off ingredients or start the timer.</p>
          </div>

          <div className="flex justify-center lg:justify-end">
            <ExamplePost />
          </div>
        </section>
      </div>

      {posts && posts.length > 0 && (
        <section aria-labelledby="recent-heading" className="rounded-t-[2.5rem] bg-cream px-6 pt-12 pb-20 sm:rounded-t-[3.5rem] sm:px-10">
          <div className="mx-auto max-w-6xl">
          <h2 id="recent-heading" className={`${sectionTitle} mb-8`}>
            Recently posted
          </h2>
          <div className="columns-1 gap-6 sm:columns-2 lg:columns-3 xl:columns-4">
            {posts.map((post) => (
              <FeedPost key={post.id} post={post} onReact={() => navigate("/signup")} />
            ))}
          </div>
          <Link
            to="/signup"
            className={`${button.secondary} mt-4`}
          >
            Sign up to see the full feed
          </Link>
          </div>
        </section>
      )}
    </div>
  );
}

export default LandingPage;
