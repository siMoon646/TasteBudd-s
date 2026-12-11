// Upload one image: get a signature from our backend, then send the file
// straight to Cloudinary. Resolves to the image's https URL.
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // Cloudinary's free-plan limit

export async function uploadImage(file, token) {
  if (!file.type.startsWith("image/")) throw new Error("That file isn't an image.");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("That image is over 10 MB. Pick a smaller one.");

  const signRes = await fetch("/api/uploads/signature", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!signRes.ok) throw new Error("Couldn't start the upload. Try again.");
  const { cloudName, apiKey, timestamp, folder, signature } = await signRes.json();

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: form,
  }).catch(() => null);
  if (!res?.ok) throw new Error("The upload didn't finish. Check your connection and try again.");
  return (await res.json()).secure_url;
}
