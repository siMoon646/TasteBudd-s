import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "../supabase";
import AppShell from "../components/AppShell";
import BandPage from "../components/BandPage";
import FeedPost from "../components/FeedPost";
import { reactToPost } from "../lib/reactToPost";
import { describePost } from "../lib/postBlocks";
import { bandTitle, button, chip, errorText, field, link, panel, sectionTitle, title } from "../lib/ui";

const PAGE_SIZE = 20;

const joined = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { month: "long", year: "numeric" });
const n = (v, one, many) => `${v.toLocaleString()} ${v === 1 ? one : many}`;

const FILTERS = [
  { id: "all", label: "Everything", test: () => true },
  { id: "recipes", label: "Recipes", test: (p) => describePost(p).isRecipe },
  { id: "quick", label: "Under 30 minutes", test: (p) => { const m = describePost(p).minutes; return m !== null && m > 0 && m <= 30; } },
];

function EditProfile({ profile, token, onSaved, onCancel }) {
  const [username, setUsername] = useState(profile.username);
  const [description, setDescription] = useState(profile.description ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e) {
    e.preventDefault();
    const name = username.trim().replace(/^@/, "");
    if (!name) return setError("Enter a username.");
    setSaving(true);
    setError("");
    const res = await fetch(`/api/users/${profile.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ username: name, description }),
    }).catch(() => null);
    setSaving(false);
    if (res?.ok) return onSaved(await res.json());
    setError(res?.status === 409 ? `@${name} is taken. Pick another username.` : "Couldn't save your changes. Try again.");
  }

  return (
    <form onSubmit={save} noValidate className="mt-5 grid gap-5">
      <h2 className={title}>Edit profile</h2>
      <label className="grid gap-2 font-semibold">
        Username
        <span className="relative">
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-normal text-ink/60">@</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "profile-error" : undefined}
            className={`${field} pl-9`}
          />
        </span>
      </label>
      <label className="grid gap-2 font-semibold">
        Bio
        <textarea
          rows={4}
          maxLength={300}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What do you like to cook or eat?"
          className={`${field} resize-y leading-relaxed`}
        />
      </label>
      {error && <p id="profile-error" role="alert" className={errorText}>{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className={button.primary}>
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button type="button" onClick={onCancel} className={button.secondary}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Profile() {
  const { userId: routeId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(undefined); // undefined = still checking
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | missing | error
  const [posts, setPosts] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [editing, setEditing] = useState(false);
  const [following, setFollowing] = useState(false);
  const [filter, setFilter] = useState("all");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, []);

  // /profile with no id means "my profile"
  const userId = routeId ?? session?.user.id;
  const isOwn = Boolean(session && userId === session.user.id);

  useEffect(() => {
    if (!routeId && session === null) navigate("/login", { replace: true });
  }, [routeId, session, navigate]);

  // Signed-in requests get viewerFollows / viewerReactions back
  const token = session?.access_token;
  const headers = useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);

  const loadPosts = useCallback(
    async (cursor) => {
      const params = new URLSearchParams({ userId, limit: String(PAGE_SIZE) });
      if (cursor) params.set("cursor", cursor);
      const res = await fetch(`/api/posts?${params}`, { headers });
      if (!res.ok) throw new Error("posts failed");
      return res.json();
    },
    [userId, headers]
  );

  const load = useCallback(async () => {
    setStatus("loading");
    setEditing(false);
    setFilter("all");
    try {
      const res = await fetch(`/api/users/${userId}`, { headers });
      if (res.status === 404) return setStatus("missing");
      if (!res.ok) throw new Error("profile failed");
      const [user, page] = await Promise.all([res.json(), loadPosts()]);
      setProfile(user);
      setFollowing(user.viewerFollows);
      setPosts(page.posts);
      setNextCursor(page.nextCursor);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [userId, headers, loadPosts]);

  useEffect(() => {
    // wait for the session check so the first request already carries the token
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch when the profile changes
    if (userId && session !== undefined) load();
  }, [userId, session, load]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const page = await loadPosts(nextCursor);
      setPosts((prev) => [...prev, ...page.posts]);
      setNextCursor(page.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }

  function react(postId, type, active) {
    if (!session) return navigate("/login");
    // keep the profile's totals in step with the tile
    const key = type === "like" ? "likesReceived" : "savesReceived";
    setProfile((p) => ({ ...p, [key]: p[key] + (active ? -1 : 1) }));
    reactToPost({ setPosts, postId, type, active, token: session.access_token });
  }

  async function toggleFollow() {
    if (!session) return navigate("/login");
    const next = !following;
    setFollowing(next);
    const res = await fetch(`/api/users/${userId}/follow`, {
      method: next ? "PUT" : "DELETE",
      headers: { Authorization: `Bearer ${session.access_token}` },
    }).catch(() => null);
    if (!res?.ok) {
      setFollowing(!next);
      setNotice(next ? "Couldn't follow. Try again." : "Couldn't unfollow. Try again.");
    } else {
      setNotice("");
    }
  }

  if (status !== "ready") {
    const heading = { loading: "Loading…", missing: "No profile here", error: "Profile didn't load" }[status];
    return (
      <AppShell current={isOwn ? "profile" : undefined}>
        <BandPage band={<h1 className={`${bandTitle} text-[clamp(2.5rem,7vw,5rem)]`}>{heading}</h1>}>
          <div className="max-w-md pt-10 text-lg">
            {status === "loading" && <p role="status">Getting this profile ready.</p>}
            {status === "missing" && (
              <>
                <p>The link may be wrong, or the account was deleted.</p>
                <Link to="/homepage" className={`${button.primary} mt-6`}>Go to your feed</Link>
              </>
            )}
            {status === "error" && (
              <div role="alert">
                <p>Check your connection and try again.</p>
                <button type="button" onClick={load} className={`${button.primary} mt-6`}>Try again</button>
              </div>
            )}
          </div>
        </BandPage>
      </AppShell>
    );
  }

  const name = profile.username;
  const active = FILTERS.find((f) => f.id === filter);
  const shown = posts.filter(active.test);
  const since = joined(profile.createdAt);

  return (
    <AppShell current={isOwn ? "profile" : undefined}>
      <BandPage
        overlap
        band={
          // Sized so the name fits on one line: Shrikhand runs about 0.8em per character
          <div className="@container">
            <h1
              className={bandTitle}
              style={{ fontSize: `clamp(2rem, calc(100cqi / ${Math.max(name.length, 4) * 0.8}), 10rem)` }}
            >
              {name}
            </h1>
          </div>
        }
      >
        <div className="grid gap-12 lg:grid-cols-[20rem_1fr] lg:gap-16">
          <aside>
            <div className="lg:sticky lg:top-8">
              <div
                aria-hidden="true"
                className="-mt-16 grid size-28 place-items-center rounded-full border-[0.375rem] border-cream bg-basil font-display text-5xl text-cream sm:-mt-20 sm:size-32"
              >
                {name[0].toUpperCase()}
              </div>

              {editing ? (
                <EditProfile
                  profile={profile}
                  token={session.access_token}
                  onCancel={() => setEditing(false)}
                  onSaved={(user) => {
                    setProfile((p) => ({ ...p, ...user }));
                    setEditing(false);
                    setNotice("Profile saved.");
                  }}
                />
              ) : (
                <>
                  <p className="mt-5 text-lg font-semibold text-ink">@{name}</p>
                  {(profile.description || isOwn) && (
                    <p className={`mt-3 max-w-[38ch] text-[1.05rem] leading-relaxed ${profile.description ? "text-ink/85" : "text-ink/60"}`}>
                      {profile.description || "Add a short bio so people know what you like to cook."}
                    </p>
                  )}
                  <p className="mt-5 max-w-[38ch] leading-relaxed text-ink/85">
                    {profile.postCount > 0
                      ? `Shared ${n(profile.postCount, "dish", "dishes")}, collected ${n(profile.likesReceived, "like", "likes")} and ${n(profile.savesReceived, "save", "saves")}. Cooking here since ${since}.`
                      : `Cooking here since ${since}.`}
                  </p>
                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    {isOwn ? (
                      <button type="button" onClick={() => { setNotice(""); setEditing(true); }} className={button.secondary}>
                        Edit profile
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={toggleFollow}
                        aria-pressed={following}
                        className={following ? button.primaryOn : button.primary}
                      >
                        {following ? "Following" : `Follow ${name}`}
                      </button>
                    )}
                  </div>
                  {notice && <p role="status" className="mt-3 font-semibold">{notice}</p>}
                </>
              )}
            </div>
          </aside>

          <section aria-labelledby="dishes-heading" className="lg:pt-16">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 id="dishes-heading" className={sectionTitle}>Dishes</h2>
              {posts.length > 0 && (
                <div role="group" aria-label="Filter dishes" className="flex flex-wrap gap-2">
                  {FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={f.id === filter}
                      onClick={() => setFilter(f.id)}
                      className={chip(f.id === filter)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {posts.length === 0 ? (
              <div className={`${panel} mt-8 max-w-[46ch]`}>
                {isOwn ? (
                  <>
                    <p className="text-xl font-semibold">Your first dish goes here.</p>
                    <p className="mt-2 text-ink/75">Post a photo, a recipe with steps, or just what you ate today.</p>
                    <Link to="/new" className={`${button.primary} mt-5`}>Share a dish</Link>
                  </>
                ) : (
                  <p className="text-xl font-semibold">{name} hasn&rsquo;t shared a dish yet.</p>
                )}
              </div>
            ) : shown.length === 0 ? (
              <p className="mt-8 text-ink/75">
                Nothing matches this filter.{" "}
                <button type="button" onClick={() => setFilter("all")} className={link}>
                  Show everything
                </button>
              </p>
            ) : (
              <div className="mt-8 columns-1 gap-6 sm:columns-2 xl:columns-3">
                {shown.map((post) => (
                  <FeedPost key={post.id} post={post} onReact={react} showAuthor={false} />
                ))}
              </div>
            )}

            {nextCursor && (
              <button type="button" onClick={loadMore} disabled={loadingMore} className={`${button.secondary} mt-4`}>
                {loadingMore ? "Loading…" : "Load more dishes"}
              </button>
            )}
          </section>
        </div>
      </BandPage>
    </AppShell>
  );
}

export default Profile;
