import { Link } from "react-router-dom";
import { describePost } from "../lib/postBlocks";

// "3h", "2d": the feed only covers the last 30 days, so days is the biggest unit
function timeAgo(iso) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

const icons = {
  likes: <path d="M10 16.5s-6-3.6-6-8A3.4 3.4 0 0 1 10 6a3.4 3.4 0 0 1 6 2.5c0 4.4-6 8-6 8Z" />,
  comments: <path d="M4 5.5h12v8H8l-4 3v-11Z" strokeLinejoin="round" />,
  saves: <path d="M6 3.5h8v13l-4-3-4 3v-13Z" strokeLinejoin="round" />,
};

function Count({ kind, value, on = false, onClick, label }) {
  const content = (
    <>
      <svg viewBox="0 0 20 20" className="size-4" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        {icons[kind]}
      </svg>
      {value}
    </>
  );
  if (!onClick) {
    return <span className="inline-flex items-center gap-1.5" aria-label={`${value} ${kind}`}>{content}</span>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={`${label}, ${value} ${kind}`}
      className={`-mx-1 inline-flex items-center gap-1.5 rounded-full px-1 hover:text-ink focus-visible:outline-3 focus-visible:outline-basil ${
        on ? (kind === "likes" ? "text-tomato-deep" : "text-basil") : ""
      }`}
    >
      {content}
    </button>
  );
}

// One dish tile, used in the feed and on profiles. Without onReact the
// counts are read-only; with showAuthor it names who posted it.
function FeedPost({ post, onReact, showAuthor = true }) {
  const reactions = post.viewerReactions ?? [];
  const liked = reactions.includes("like");
  const saved = reactions.includes("save");
  const image = post.images?.[0];
  const username = post.user?.username ?? "someone";
  const { tags } = describePost(post);

  return (
    <article className="mb-6 break-inside-avoid text-ink">
      {image ? (
        <>
          <img
            src={image}
            alt={post.caption ? post.caption.slice(0, 120) : `Dish from @${username}`}
            loading="lazy"
            className="block w-full rounded-[1.75rem] bg-crust object-cover"
          />
          {post.caption && <p className="mt-3 text-[0.95rem] leading-snug">{post.caption}</p>}
        </>
      ) : (
        <p className="rounded-[1.75rem] bg-crust px-6 py-7 text-[1.35rem] leading-tight font-semibold break-words">
          {post.caption}
        </p>
      )}

      {showAuthor && (
        <p className="mt-2 text-sm">
          {post.user?.id ? (
            <Link to={`/profile/${post.user.id}`} className="font-semibold hover:underline focus-visible:outline-3 focus-visible:outline-basil">
              @{username}
            </Link>
          ) : (
            <span className="font-semibold">@{username}</span>
          )}{" "}
          <span className="text-ink/60">{timeAgo(post.createdAt)}</span>
        </p>
      )}

      {tags.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="In this post">
          {tags.map((t) => (
            <li key={t} className="rounded-full border border-basil/40 px-2.5 py-0.5 text-xs font-medium text-basil">{t}</li>
          ))}
        </ul>
      )}

      <div className="mt-2.5 flex gap-4 text-sm text-ink/70">
        <Count
          kind="likes"
          value={post.likeCount}
          on={liked}
          label={liked ? "Unlike" : "Like"}
          onClick={onReact && (() => onReact(post.id, "like", liked))}
        />
        <Count kind="comments" value={post.commentCount} />
        <Count
          kind="saves"
          value={post.saveCount}
          on={saved}
          label={saved ? "Unsave" : "Save"}
          onClick={onReact && (() => onReact(post.id, "save", saved))}
        />
      </div>
    </article>
  );
}

export default FeedPost;
