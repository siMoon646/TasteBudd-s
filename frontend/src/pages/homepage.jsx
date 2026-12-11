import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabase";
import FeedPost from "../components/FeedPost";
import AppShell from "../components/AppShell";
import { reactToPost } from "../lib/reactToPost";
import BandPage from "../components/BandPage";
import { bandTitle, button, panel } from "../lib/ui";

const PAGE_SIZE = 20;

async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function Home() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState("");

  const loadPage = useCallback(async (cursor) => {
    const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
    if (cursor) params.set("cursor", cursor);
    const res = await fetch(`/api/feed?${params}`, { headers: await authHeaders() });
    if (!res.ok) throw new Error(`Feed request failed: ${res.status}`);
    return res.json();
  }, []);

  const loadFirstPage = useCallback(async () => {
    setStatus("loading");
    try {
      const data = await loadPage();
      setPosts(data.posts);
      setNextCursor(data.nextCursor);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [loadPage]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    loadFirstPage();
  }, [loadFirstPage]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const data = await loadPage(nextCursor);
      // offset paging can repeat a post when scores shift, so skip ones we already have
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...data.posts.filter((p) => !seen.has(p.id))];
      });
      setNextCursor(data.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }

  // Like/save a post; signed-out visitors go to login first
  async function react(postId, type, active) {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return navigate("/login");
    reactToPost({ setPosts, postId, type, active, token: data.session.access_token });
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) => p.caption.toLowerCase().includes(q) || p.user?.username?.toLowerCase().includes(q)
    );
  }, [posts, query]);

  return (
    <AppShell current="home">
      <BandPage band={<h1 className={`${bandTitle} max-w-[20ch] text-[clamp(2.5rem,7vw,5.5rem)]`}>What people are cooking?</h1>}>
        <div className="flex flex-wrap items-center justify-between gap-4 pt-10 pb-8">
          <label className="relative block w-full sm:w-96">
            <span className="sr-only">Search posts</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 fill-none stroke-current stroke-2 text-ink/60">
              <circle cx="11" cy="11" r="6" />
              <path d="m15.5 15.5 4 4" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes or people"
              className="w-full rounded-full border-2 border-ink/25 bg-white/60 py-2.5 pr-4 pl-11 text-ink placeholder:text-ink/45 focus:border-ink focus:outline-none"
            />
          </label>
        </div>

        {status === "loading" && <p role="status" className="text-lg">Loading the feed…</p>}

        {status === "error" && (
          <div role="alert" className={`${panel} max-w-[46ch]`}>
            <p className="text-xl font-semibold">The feed didn&rsquo;t load.</p>
            <p className="mt-2 text-ink/75">Check your connection and try again.</p>
            <button type="button" onClick={loadFirstPage} className={`${button.primary} mt-5`}>
              Try again
            </button>
          </div>
        )}

        {status === "ready" && posts.length === 0 && (
          <div className={`${panel} max-w-[46ch]`}>
            <p className="text-xl font-semibold">Nothing new in the last 30 days.</p>
            <p className="mt-2 text-ink/75">Dishes people share will show up here. Check back soon.</p>
          </div>
        )}

        {status === "ready" && posts.length > 0 && visible.length === 0 && (
          <p className="text-ink/75">No loaded dishes match &ldquo;{query.trim()}&rdquo;.</p>
        )}

        {visible.length > 0 && (
          <div className="columns-1 gap-6 sm:columns-2 xl:columns-3 2xl:columns-4">
            {visible.map((post) => (
              <FeedPost key={post.id} post={post} onReact={react} />
            ))}
          </div>
        )}

        {status === "ready" && nextCursor && !query.trim() && (
          <button type="button" onClick={loadMore} disabled={loadingMore} className={`${button.secondary} mt-4`}>
            {loadingMore ? "Loading…" : "Load more dishes"}
          </button>
        )}
      </BandPage>
    </AppShell>
  );
}

export default Home;
