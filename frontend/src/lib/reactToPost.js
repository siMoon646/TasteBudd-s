// Optimistic like/save on a list of posts: update the post right away,
// roll back if the API says no. `setPosts` is the list's state setter.
export async function reactToPost({ setPosts, postId, type, active, token }) {
  const countKey = type === "like" ? "likeCount" : "saveCount";
  const apply = (on) =>
    setPosts((prev) =>
      prev.map((p) =>
        p.id !== postId
          ? p
          : {
              ...p,
              [countKey]: p[countKey] + (on ? 1 : -1),
              viewerReactions: on
                ? [...p.viewerReactions, type]
                : p.viewerReactions.filter((r) => r !== type),
            }
      )
    );
  apply(!active);
  const res = await fetch(`/api/posts/${postId}/reactions/${type}`, {
    method: active ? "DELETE" : "PUT",
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!res?.ok) apply(active);
}
