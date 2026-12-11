// What a post is made of, for the little tags on a tile ("9 ingredients",
// "7 steps", "12 min", "Video") and for the profile's filters.
// Module data shapes are documented in backend/prisma/schema.prisma.

export function formatMinutes(total) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h && m) return `${h} hr ${m} min`;
  return h ? `${h} hr` : `${m} min`;
}

export function describePost(post) {
  const modules = post.modules ?? [];
  const tags = [];
  let minutes = null;
  let steps = false;
  for (const { moduleType, data } of modules) {
    const count = data?.items?.length ?? 0;
    if (moduleType === "checklist" && count) tags.push(`${count} ${count === 1 ? "ingredient" : "ingredients"}`);
    if (moduleType === "numbered_list" && count) {
      steps = true;
      tags.push(`${count} ${count === 1 ? "step" : "steps"}`);
    }
    if (moduleType === "timer" && minutes === null) {
      minutes = (data?.hours ?? 0) * 60 + (data?.minutes ?? 0);
      if (minutes > 0) tags.push(formatMinutes(minutes));
    }
    if (moduleType === "video") tags.push("Video");
  }
  // a recipe is a post with steps to follow
  return { tags, isRecipe: steps, minutes };
}
