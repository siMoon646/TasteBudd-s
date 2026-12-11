import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../supabase";
import AppShell from "../components/AppShell";
import BandPage from "../components/BandPage";
import FeedPost from "../components/FeedPost";
import { uploadImage } from "../lib/uploadImage";
import { bandTitle, button, chip, errorText, field, fieldError, hint, sectionTitle } from "../lib/ui";

const MAX_PHOTOS = 6;
const newId = () => crypto.randomUUID();

// The blocks a post can be built from, in the order they're offered
const BLOCKS = {
  checklist: { label: "Ingredients", make: () => ({ items: [{ id: newId(), text: "" }] }) },
  numbered_list: { label: "Steps", make: () => ({ items: [{ id: newId(), text: "" }] }) },
  timer: { label: "Timer", make: () => ({ hours: "", minutes: "", label: "" }) },
  video: { label: "Video", make: () => ({ url: "" }) },
  text: { label: "Text", make: () => ({ body: "" }) },
  body_image: { label: "Photo", make: () => ({ url: "", alt: "", uploading: false }) },
};

// youtu.be/ID, youtube.com/watch?v=ID, /shorts/ID, /embed/ID, or a bare ID
function youtubeId(input) {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

// Turn one block's form state into the API's module shape. Returns
// { module } or { error }; with lenient, unfinished blocks are skipped
// instead of erroring (used for the live preview).
function toModule(block, lenient = false) {
  const skip = (error) => (lenient ? {} : { error });
  switch (block.type) {
    case "checklist":
    case "numbered_list": {
      const items = block.items.filter((i) => i.text.trim());
      if (!items.length) return skip(block.type === "checklist" ? "Add at least one ingredient." : "Add at least one step.");
      return {
        module: {
          moduleType: block.type,
          data: {
            items: items.map((i) => (block.type === "checklist" ? { id: i.id, text: i.text.trim(), checked: false } : { id: i.id, text: i.text.trim() })),
          },
        },
      };
    }
    case "timer": {
      const hours = Number(block.hours || 0);
      const minutes = Number(block.minutes || 0);
      if (!Number.isInteger(hours) || hours < 0 || hours > 99) return skip("Hours must be a whole number from 0 to 99.");
      if (!Number.isInteger(minutes) || minutes < 0 || minutes > 59) return skip("Minutes must be a whole number from 0 to 59.");
      if (!hours && !minutes) return skip("Set how long the timer runs.");
      const data = { hours, minutes };
      if (block.label.trim()) data.label = block.label.trim();
      return { module: { moduleType: "timer", data } };
    }
    case "video": {
      const id = youtubeId(block.url);
      if (!id) return skip("Paste a YouTube link, like youtube.com/watch?v=…");
      return { module: { moduleType: "video", data: { video_id: id } } };
    }
    case "text":
      if (!block.body.trim()) return skip("Write something, or remove this block.");
      return { module: { moduleType: "text", data: { body: block.body.trim() } } };
    case "body_image": {
      if (block.uploading) return skip("Wait for the photo to finish uploading.");
      if (!block.url) return skip("Add a photo, or remove this block.");
      const data = { url: block.url };
      if (block.alt.trim()) data.alt = block.alt.trim();
      return { module: { moduleType: "body_image", data } };
    }
    default:
      return skip("Unknown block.");
  }
}

// Ingredients and steps: one input per line. Enter adds a line after this
// one; Backspace on an empty line removes it.
function ItemList({ block, onChange, ordered }) {
  const refs = useRef({});
  const [focusId, setFocusId] = useState(null);

  useEffect(() => {
    if (focusId) refs.current[focusId]?.focus();
  }, [focusId, block.items]);

  const setItems = (items) => onChange({ ...block, items });
  const noun = ordered ? "step" : "ingredient";

  return (
    <div>
      <ol className="grid gap-2">
        {block.items.map((item, i) => (
          <li key={item.id} className="flex items-center gap-3">
            <span aria-hidden="true" className="w-6 shrink-0 text-right font-semibold text-basil">
              {ordered ? `${i + 1}.` : "–"}
            </span>
            <input
              ref={(el) => (refs.current[item.id] = el)}
              type="text"
              value={item.text}
              aria-label={`${ordered ? "Step" : "Ingredient"} ${i + 1}`}
              placeholder={ordered ? "Describe this step" : "e.g. 2 cups flour"}
              onChange={(e) => setItems(block.items.map((it) => (it.id === item.id ? { ...it, text: e.target.value } : it)))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const next = { id: newId(), text: "" };
                  setItems([...block.items.slice(0, i + 1), next, ...block.items.slice(i + 1)]);
                  setFocusId(next.id);
                } else if (e.key === "Backspace" && !item.text && block.items.length > 1) {
                  e.preventDefault();
                  setItems(block.items.filter((it) => it.id !== item.id));
                  setFocusId(block.items[Math.max(0, i - 1)].id);
                }
              }}
              className={`${field} py-2`}
            />
            <button
              type="button"
              onClick={() => setItems(block.items.length > 1 ? block.items.filter((it) => it.id !== item.id) : [{ id: newId(), text: "" }])}
              aria-label={`Remove ${noun} ${i + 1}`}
              className="shrink-0 rounded-full px-2 text-xl leading-none text-ink/60 hover:text-ink focus-visible:outline-3 focus-visible:outline-basil"
            >
              ×
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => {
          const next = { id: newId(), text: "" };
          setItems([...block.items, next]);
          setFocusId(next.id);
        }}
        className="mt-3 ml-9 text-sm font-semibold text-basil underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-basil"
      >
        Add {noun}
      </button>
      <p className={`${hint} mt-2 ml-9`}>Press Enter for a new line.</p>
    </div>
  );
}

function BlockEditor({ block, index, count, error, onChange, onMove, onRemove, token }) {
  const [uploadError, setUploadError] = useState("");
  const label = BLOCKS[block.type].label;
  const control = "rounded-full px-2.5 py-1 text-sm font-semibold hover:bg-cream disabled:opacity-40 focus-visible:outline-3 focus-visible:outline-basil";

  async function pickBodyImage(file) {
    if (!file) return;
    setUploadError("");
    onChange((b) => ({ ...b, uploading: true }));
    try {
      const url = await uploadImage(file, token);
      // updater form: keeps anything typed (like the description) during the upload
      onChange((b) => ({ ...b, url, uploading: false }));
    } catch (e) {
      setUploadError(e.message);
      onChange((b) => ({ ...b, uploading: false }));
    }
  }

  return (
    <li className="rounded-[1.75rem] bg-crust px-5 py-5 sm:px-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-semibold">{label}</h3>
        <div className="flex gap-1">
          <button type="button" className={control} disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${label} block up`}>Up</button>
          <button type="button" className={control} disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Move ${label} block down`}>Down</button>
          <button type="button" className={control} onClick={onRemove} aria-label={`Remove ${label} block`}>Remove</button>
        </div>
      </div>

      {(block.type === "checklist" || block.type === "numbered_list") && (
        <ItemList block={block} onChange={onChange} ordered={block.type === "numbered_list"} />
      )}

      {block.type === "timer" && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm font-semibold">
            Hours
            <input type="number" min="0" max="99" inputMode="numeric" value={block.hours} onChange={(e) => onChange({ ...block, hours: e.target.value })} className={`${field} w-24 py-2`} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Minutes
            <input type="number" min="0" max="59" inputMode="numeric" value={block.minutes} onChange={(e) => onChange({ ...block, minutes: e.target.value })} className={`${field} w-24 py-2`} />
          </label>
          <label className="grid min-w-48 flex-1 gap-1 text-sm font-semibold">
            What it&rsquo;s timing (optional)
            <input type="text" value={block.label} placeholder="e.g. Bake" onChange={(e) => onChange({ ...block, label: e.target.value })} className={`${field} py-2`} />
          </label>
        </div>
      )}

      {block.type === "video" && (
        <label className="grid gap-1 text-sm font-semibold">
          YouTube link
          <input type="url" value={block.url} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => onChange({ ...block, url: e.target.value })} className={`${field} py-2`} />
        </label>
      )}

      {block.type === "text" && (
        <textarea
          rows={4}
          value={block.body}
          aria-label="Text"
          placeholder="Tips, a story, substitutions…"
          onChange={(e) => onChange({ ...block, body: e.target.value })}
          className={`${field} resize-y leading-relaxed`}
        />
      )}

      {block.type === "body_image" && (
        <div className="grid gap-3">
          {block.url ? (
            <img src={block.url} alt={block.alt || ""} className="max-h-64 w-full rounded-2xl object-cover" />
          ) : (
            <label className={`${button.secondary} w-fit cursor-pointer`}>
              {block.uploading ? "Uploading…" : "Choose a photo"}
              <input type="file" accept="image/*" className="sr-only" disabled={block.uploading} onChange={(e) => pickBodyImage(e.target.files?.[0])} />
            </label>
          )}
          <label className="grid gap-1 text-sm font-semibold">
            Describe the photo (for people who can&rsquo;t see it)
            <input type="text" value={block.alt} onChange={(e) => onChange({ ...block, alt: e.target.value })} className={`${field} py-2`} />
          </label>
          {uploadError && <p className={fieldError}>{uploadError}</p>}
        </div>
      )}

      {error && <p role="alert" className={`${fieldError} mt-3`}>{error}</p>}
    </li>
  );
}

function NewPost() {
  const navigate = useNavigate();
  const [session, setSession] = useState(undefined);
  const [photos, setPhotos] = useState([]); // [{ key, url?, name, uploading, error? }]
  const [caption, setCaption] = useState("");
  const [blocks, setBlocks] = useState([]);
  const [blockErrors, setBlockErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [sharing, setSharing] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) navigate("/login", { replace: true });
      else setSession(data.session);
    });
  }, [navigate]);

  const token = session?.access_token;

  async function addPhotos(fileList) {
    const files = [...fileList].slice(0, MAX_PHOTOS - photos.length);
    if (!files.length) return;
    setFormError("");
    const added = files.map((f) => ({ key: newId(), name: f.name, uploading: true }));
    setPhotos((p) => [...p, ...added]);
    await Promise.all(
      files.map(async (file, i) => {
        const key = added[i].key;
        try {
          const url = await uploadImage(file, token);
          setPhotos((p) => p.map((ph) => (ph.key === key ? { ...ph, url, uploading: false } : ph)));
        } catch (e) {
          setPhotos((p) => p.map((ph) => (ph.key === key ? { ...ph, uploading: false, error: e.message } : ph)));
        }
      })
    );
  }

  // next is a block or an updater function (for changes that land after an upload)
  const updateBlock = (key, next) =>
    setBlocks((bs) => bs.map((b) => (b.key === key ? (typeof next === "function" ? next(b) : next) : b)));
  const moveBlock = (i, dir) =>
    setBlocks((bs) => {
      const next = [...bs];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      return next;
    });

  async function share(e) {
    e.preventDefault();
    setFormError("");
    const images = photos.filter((p) => p.url).map((p) => p.url);
    if (photos.some((p) => p.uploading)) return setFormError("Wait for your photos to finish uploading.");
    if (!caption.trim() && !images.length) return setFormError("Add a photo or a caption so people know what they're looking at.");

    const errors = {};
    const modules = [];
    for (const block of blocks) {
      const { module, error } = toModule(block);
      if (error) errors[block.key] = error;
      else modules.push(module);
    }
    setBlockErrors(errors);
    if (Object.keys(errors).length) return setFormError("Some blocks need fixing first. They're marked below.");

    setSharing(true);
    const res = await fetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ caption: caption.trim(), images, modules }),
    }).catch(() => null);
    setSharing(false);
    if (res?.ok) return navigate("/profile");
    const body = await res?.json().catch(() => null);
    setFormError(body?.error ? `Couldn't share this dish: ${body.error}.` : "Couldn't share this dish. Check your connection and try again.");
  }

  // What the tile will look like, built from whatever's filled in so far
  const preview = {
    id: "preview",
    caption: caption.trim() || (photos.some((p) => p.url) ? "" : "Your caption shows up here."),
    images: photos.filter((p) => p.url).map((p) => p.url),
    likeCount: 0,
    commentCount: 0,
    saveCount: 0,
    createdAt: new Date().toISOString(),
    user: { username: session?.user.user_metadata?.username ?? "you" },
    modules: blocks.map((b) => toModule(b, true).module).filter(Boolean),
  };

  return (
    <AppShell current="new">
      <BandPage band={<h1 className={`${bandTitle} text-[clamp(2.5rem,7vw,5.5rem)]`}>Share a dish</h1>}>
        <form onSubmit={share} noValidate className="grid gap-12 pt-10 lg:grid-cols-[1fr_20rem] lg:gap-16">
          <div className="grid min-w-0 content-start gap-10">
            <section aria-labelledby="photos-heading">
              <h2 id="photos-heading" className={sectionTitle}>Photos</h2>
              <p className={`${hint} mt-1`}>Up to {MAX_PHOTOS}. The first one leads your post.</p>
              <div
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); addPhotos(e.dataTransfer.files); }}
                className={`mt-4 rounded-[1.75rem] border-2 border-dashed p-5 transition-colors ${dragging ? "border-basil bg-basil/10" : "border-ink/25"}`}
              >
                {photos.length > 0 && (
                  <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {photos.map((p, i) => (
                      <li key={p.key} className="relative">
                        {p.url ? (
                          <img src={p.url} alt={`Photo ${i + 1}`} className="aspect-square w-full rounded-2xl object-cover" />
                        ) : (
                          <div className="grid aspect-square place-items-center rounded-2xl bg-crust p-3 text-center text-sm">
                            {p.uploading ? "Uploading…" : <span className="font-semibold text-tomato-deep">{p.error}</span>}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setPhotos((ps) => ps.filter((x) => x.key !== p.key))}
                          aria-label={`Remove photo ${i + 1}`}
                          className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-ink text-lg leading-none text-cream focus-visible:outline-3 focus-visible:outline-basil"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {photos.length < MAX_PHOTOS && (
                  <div className="flex flex-wrap items-center gap-4">
                    <label className={`${button.secondary} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-basil`}>
                      Add photos
                      <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
                    </label>
                    <span className="text-ink/70">or drag them here</span>
                  </div>
                )}
              </div>
            </section>

            <section>
              <label htmlFor="caption" className={sectionTitle}>Caption</label>
              <textarea
                id="caption"
                rows={3}
                maxLength={2000}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="What did you make? Anything people should know?"
                className={`${field} mt-4 resize-y leading-relaxed`}
              />
            </section>

            <section aria-labelledby="blocks-heading">
              <h2 id="blocks-heading" className={sectionTitle}>Recipe and extras</h2>
              <p className={`${hint} mt-1`}>Add the pieces that help someone cook it. All optional.</p>
              {blocks.length > 0 && (
                <ol className="mt-5 grid gap-4">
                  {blocks.map((b, i) => (
                    <BlockEditor
                      key={b.key}
                      block={b}
                      index={i}
                      count={blocks.length}
                      error={blockErrors[b.key]}
                      token={token}
                      onChange={(next) => updateBlock(b.key, next)}
                      onMove={(dir) => moveBlock(i, dir)}
                      onRemove={() => setBlocks((bs) => bs.filter((x) => x.key !== b.key))}
                    />
                  ))}
                </ol>
              )}
              <div role="group" aria-label="Add a block" className="mt-5 flex flex-wrap gap-2">
                {Object.entries(BLOCKS).map(([type, { label, make }]) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setBlocks((bs) => [...bs, { key: newId(), type, ...make() }])}
                    className={chip(false)}
                  >
                    + {label}
                  </button>
                ))}
              </div>
            </section>

            <div className="flex flex-wrap items-center gap-3 border-t-2 border-crust pt-8">
              <button type="submit" disabled={sharing || !session} className={button.primary}>
                {sharing ? "Sharing…" : "Share dish"}
              </button>
              <Link to="/homepage" className={button.secondary}>Cancel</Link>
              {formError && <p role="alert" className={`${errorText} w-full`}>{formError}</p>}
            </div>
          </div>

          <aside aria-labelledby="preview-heading" className="lg:sticky lg:top-8 lg:self-start">
            <h2 id="preview-heading" className={sectionTitle}>Preview</h2>
            <p className={`${hint} mt-1 mb-5`}>How your dish shows up in the feed.</p>
            {/* inert: a picture of the tile, not something to click or tab into */}
            <div inert>
              <FeedPost post={preview} />
            </div>
          </aside>
        </form>
      </BandPage>
    </AppShell>
  );
}

export default NewPost;
