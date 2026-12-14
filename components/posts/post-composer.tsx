"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ConditionCode } from "@/types/catalog";
import type { Priority } from "@/types/user-data";
import type { ValuationItem } from "@/app/api/market/valuations/route";
import { formatMyr } from "@/lib/format";
import { getPhoto } from "@/lib/photos/store";
import { buildPostItem } from "@/lib/posts/build";
import { paginate, showsSampleMarket } from "@/lib/posts/layout";
import { encodePostRequest } from "@/lib/posts/payload";
import { generatePostText } from "@/lib/posts/text";
import {
  KIND_LABEL,
  POST_SIZES,
  POST_TEMPLATES,
  type PostItem,
  type PostKind,
  type PostOptions,
  type PostSize,
  type PostTemplate,
  type PriceMode,
  type TextChannel,
} from "@/lib/posts/types";
import { valuationKey } from "@/lib/user-data/valuation";
import { CardImage } from "@/components/cards/card-image";
import { Field } from "@/components/ui/field";
import { AlertIcon, CameraIcon, ChevronLeftIcon, ChevronRightIcon, CopyIcon, DownloadIcon, ShareIcon } from "@/components/ui/icons";
import { Segmented } from "@/components/ui/segmented";
import { buttonClass, inputClass, panelClass } from "@/components/ui/styles";

/** One list entry as the composer sees it, for WTB and WTS alike. */
export interface ComposerRow {
  id: string;
  variantId: string;
  condition: ConditionCode;
  quantity: number;
  /** Target (WTB) or asking (WTS) price per copy. */
  priceMyr: number | null;
  priority?: Priority;
  reserved?: boolean;
  negotiable?: boolean;
  description?: string;
  /** WTS: the seller's photos on this device; the first is the cover. */
  photoIds?: string[];
  /** Small status text in the card picker, e.g. "Draft". */
  tag?: string;
  includedByDefault: boolean;
}

export function ComposerSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-busy="true">
      <div className="aspect-[4/5] animate-pulse rounded-xl bg-surface-2" />
      <div className="h-96 animate-pulse rounded-xl bg-surface-2" />
    </div>
  );
}

/** Debounce fast-changing input (typing) before it triggers image renders. */
function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("read"));
    reader.readAsDataURL(blob);
  });
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

type Status = { tone: "ok" | "error"; text: string } | null;

const OWN_PRICE_SHORT: Record<PostKind, string> = { wtb: "Target", wts: "Asking" };
const MAX_SHARE_FILES = 20;

export function PostComposer({
  kind,
  listName,
  rows,
  byKey,
  defaultContact,
}: {
  kind: PostKind;
  listName: string;
  rows: ComposerRow[];
  byKey: Map<string, ValuationItem>;
  defaultContact: string;
}) {
  const hasOwnPrices = rows.some((r) => r.priceMyr !== null);
  const hasPhotos = rows.some((r) => (r.photoIds?.length ?? 0) > 0);
  const [template, setTemplate] = useState<PostTemplate>(kind === "wts" && hasPhotos ? "showcase" : "grid");
  const [size, setSize] = useState<PostSize>("portrait");
  const [priceMode, setPriceMode] = useState<PriceMode>(hasOwnPrices ? "own" : "none");
  const [title, setTitle] = useState(listName);
  const [contact, setContact] = useState(defaultContact);
  const [channel, setChannel] = useState<TextChannel>("facebook");
  const [included, setIncluded] = useState<Set<string>>(() => new Set(rows.filter((r) => r.includedByDefault).map((r) => r.id)));
  const [useOwnPhotos, setUseOwnPhotos] = useState(hasPhotos);
  const [attachPhotos, setAttachPhotos] = useState(false);
  const [textOverride, setTextOverride] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<Status>(null);

  const chosen = useMemo(
    () => rows.filter((r) => included.has(r.id) && byKey.has(valuationKey(r.variantId, r.condition))),
    [rows, included, byKey],
  );
  const items: PostItem[] = useMemo(
    () =>
      chosen.map((r) => {
        const v = byKey.get(valuationKey(r.variantId, r.condition))!;
        const item = buildPostItem({
          key: r.id,
          card: v.card,
          language: v.language,
          variantLabel: v.variantLabel,
          summary: v.summary,
          condition: r.condition,
          quantity: r.quantity,
          priceMyr: r.priceMyr,
          priority: r.priority,
        });
        return { ...item, reserved: r.reserved, negotiable: r.negotiable, note: r.description };
      }),
    [chosen, byKey],
  );

  const options: PostOptions = { kind, template, size, priceMode, title, contact };
  const generated = generatePostText(items, options, channel);
  const text = textOverride ?? generated;

  const debouncedTitle = useDebounced(title, 400);
  const debouncedContact = useDebounced(contact, 400);
  const encoded = useMemo(
    () =>
      encodePostRequest({
        options: { kind, template, size, priceMode, title: debouncedTitle, contact: debouncedContact },
        items: chosen.map((r) => ({
          variantId: r.variantId,
          condition: r.condition,
          quantity: r.quantity,
          priceMyr: r.priceMyr,
          reserved: r.reserved,
          negotiable: r.negotiable,
        })),
      }),
    [kind, template, size, priceMode, debouncedTitle, debouncedContact, chosen],
  );

  const pages = paginate(items, template, size);
  const pageCount = pages.length;
  const current = Math.min(page, pageCount - 1);
  const { width, height } = POST_SIZES[size];
  const sampleShown = showsSampleMarket(items, priceMode);
  const photoMode = useOwnPhotos && chosen.some((r) => (r.photoIds?.length ?? 0) > 0);
  const filePrefix = `kad-${kind}`;

  // Rendered PNGs, cached per payload + page so preview, download and share
  // reuse one render. Thumbnails (as data URIs) are cached per photo id.
  const renders = useRef(new Map<string, Promise<Blob>>());
  const thumbs = useRef(new Map<string, Promise<string | null>>());
  const indexById = useMemo(() => new Map(chosen.map((r, i) => [r.id, i])), [chosen]);
  const rowById = useMemo(() => new Map(chosen.map((r) => [r.id, r])), [chosen]);

  function thumbUri(photoId: string): Promise<string | null> {
    let p = thumbs.current.get(photoId);
    if (!p) {
      p = getPhoto(photoId)
        .then((photo) => (photo ? blobToDataUri(photo.thumb) : null))
        .catch(() => null);
      thumbs.current.set(photoId, p);
    }
    return p;
  }

  const cacheKey = (p: number) => `${encoded}|${photoMode ? "photos" : "art"}|${p}`;

  function renderPage(p: number): Promise<Blob> {
    const key = cacheKey(p);
    const hit = renders.current.get(key);
    if (hit) return hit;
    const job = (async () => {
      let res: Response;
      const pageItems = pages[p] ? [...pages[p].heroes, ...pages[p].items] : [];
      const withPhotos = photoMode ? pageItems.filter((i) => rowById.get(i.key)?.photoIds?.[0]) : [];
      if (withPhotos.length === 0) {
        res = await fetch(`/api/posts/image?d=${encoded}&page=${p}`);
      } else {
        const photos: Record<string, string> = {};
        await Promise.all(
          withPhotos.map(async (i) => {
            const uri = await thumbUri(rowById.get(i.key)!.photoIds![0]);
            if (uri) photos[String(indexById.get(i.key))] = uri;
          }),
        );
        res = await fetch("/api/posts/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ d: encoded, page: p, photos }),
        });
      }
      if (!res.ok) throw new Error(`Render failed (${res.status})`);
      return res.blob();
    })();
    job.catch(() => renders.current.delete(key));
    renders.current.set(key, job);
    return job;
  }

  function toggle(id: string) {
    setIncluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus({ tone: "ok", text: "Post text copied" });
    } catch {
      setStatus({ tone: "error", text: "Couldn't copy automatically. Select the text and copy it manually." });
    }
  }

  async function download(pageIndexes: number[]) {
    try {
      setStatus({ tone: "ok", text: pageIndexes.length > 1 ? "Preparing images…" : "Preparing image…" });
      for (const p of pageIndexes) {
        const blob = await renderPage(p);
        const suffix = pageCount > 1 ? `-${p + 1}of${pageCount}` : "";
        saveBlob(blob, `${filePrefix}-${size}${suffix}.png`);
        // Browsers can drop downloads fired in the same instant.
        await new Promise((r) => setTimeout(r, 300));
      }
      setStatus(null);
    } catch {
      setStatus({ tone: "error", text: "Couldn't create the image. Try again." });
    }
  }

  // Share needs a user gesture that some browsers (Safari) expire while we
  // prepare files, so files are cached for a second tap.
  const shareCache = useRef<{ key: string; files: File[] } | null>(null);
  async function share() {
    if (!navigator.share) {
      await copyText();
      setStatus({ tone: "error", text: "Sharing isn't supported in this browser. Text copied; download the image to post it." });
      return;
    }
    const key = `${cacheKey(-1)}|${attachPhotos}`;
    try {
      let files = shareCache.current?.key === key ? shareCache.current.files : null;
      if (!files && typeof navigator.canShare === "function") {
        setStatus({ tone: "ok", text: "Preparing images…" });
        const pngs = await Promise.all(
          pages.map(async (_, p) => new File([await renderPage(p)], `${filePrefix}-${p + 1}.png`, { type: "image/png" })),
        );
        const originals: File[] = [];
        if (attachPhotos) {
          for (const r of chosen) {
            for (const id of r.photoIds ?? []) {
              if (pngs.length + originals.length >= MAX_SHARE_FILES) break;
              const photo = await getPhoto(id);
              if (photo) originals.push(new File([photo.full], `${filePrefix}-photo-${originals.length + 1}.jpg`, { type: "image/jpeg" }));
            }
          }
        }
        files = [...pngs, ...originals];
        shareCache.current = { key, files };
      }
      if (files && navigator.canShare({ files })) await navigator.share({ files, text });
      else await navigator.share({ text });
      setStatus(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return setStatus(null);
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        return setStatus({ tone: "ok", text: "Images are ready. Tap Share again." });
      }
      setStatus({ tone: "error", text: "Couldn't share. Try downloading the images instead." });
    }
  }

  const photoCount = chosen.reduce((n, r) => n + (r.photoIds?.length ?? 0), 0);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section aria-label="Image preview" className="flex flex-col gap-3 lg:sticky lg:top-6">
        <Preview
          key={cacheKey(current)}
          load={() => renderPage(current)}
          width={width}
          height={height}
          alt={`${KIND_LABEL[kind]} post image, page ${current + 1} of ${pageCount}`}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {pageCount > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setPage(Math.max(0, current - 1))}
                  disabled={current === 0}
                  aria-label="Previous image"
                  className={buttonClass("ghost", "sm")}
                >
                  <ChevronLeftIcon size={18} />
                </button>
                <span className="min-w-16 text-center text-sm tabular-nums text-muted" aria-live="polite">
                  {current + 1} of {pageCount}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(Math.min(pageCount - 1, current + 1))}
                  disabled={current >= pageCount - 1}
                  aria-label="Next image"
                  className={buttonClass("ghost", "sm")}
                >
                  <ChevronRightIcon size={18} />
                </button>
              </>
            ) : (
              <span className="text-sm text-muted">1 image</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => download([current])} disabled={items.length === 0} className={buttonClass("secondary", "sm")}>
              <DownloadIcon size={18} /> {pageCount > 1 ? "This image" : "Download PNG"}
            </button>
            {pageCount > 1 && (
              <button type="button" onClick={() => download(pages.map((_, p) => p))} className={buttonClass("secondary", "sm")}>
                <DownloadIcon size={18} /> All {pageCount}
              </button>
            )}
            <button type="button" onClick={share} disabled={items.length === 0} className={buttonClass("primary", "sm")}>
              <ShareIcon size={18} /> Share
            </button>
          </div>
        </div>
        {pageCount > 1 && (
          <p className="text-xs text-muted">
            {items.length} cards split across {pageCount} images to stay readable. Post them together as an album or carousel.
          </p>
        )}
        <p role="status" className={`min-h-5 text-sm ${status?.tone === "error" ? "text-loss" : "text-fg-2"}`}>
          {status?.text}
        </p>
      </section>

      <div className="flex flex-col gap-5">
        <section aria-label="Design" className={`${panelClass} flex flex-col gap-4 p-4`}>
          <Segmented
            label="Template"
            value={template}
            onChange={(v) => {
              setTemplate(v);
              setPage(0);
            }}
            options={(Object.keys(POST_TEMPLATES) as PostTemplate[]).map((t) => ({ value: t, label: POST_TEMPLATES[t].label, hint: POST_TEMPLATES[t].description }))}
          />
          <Segmented
            label="Size"
            value={size}
            onChange={(v) => {
              setSize(v);
              setPage(0);
            }}
            options={(Object.keys(POST_SIZES) as PostSize[]).map((s) => ({ value: s, label: POST_SIZES[s].label, hint: POST_SIZES[s].hint }))}
          />
          <p className="-mt-2 text-xs text-muted">
            {POST_SIZES[size].width}×{POST_SIZES[size].height} · {POST_SIZES[size].hint}
          </p>
          <Segmented
            label="Prices shown"
            value={priceMode}
            onChange={setPriceMode}
            options={(["own", "market", "both", "none"] as PriceMode[]).map((m) => ({
              value: m,
              label: m === "own" ? OWN_PRICE_SHORT[kind] : m === "market" ? "Market" : m === "both" ? "Both" : "None",
            }))}
          />
          {!hasOwnPrices && (priceMode === "own" || priceMode === "both") && (
            <p className="-mt-2 text-xs text-muted">
              {kind === "wtb"
                ? "No target prices set yet, so cards show “Open to offers”. Edit cards on your list to add targets."
                : "No asking prices set yet, so cards show “Price on request”."}
            </p>
          )}
          {sampleShown && (
            <p className="-mt-1 flex gap-2 rounded-lg bg-warn-bg p-3 text-xs text-warn-fg">
              <AlertIcon size={16} className="shrink-0" />
              Market references are illustrative sample data, not real prices. The post will say so. For real posts, use
              your {kind === "wtb" ? "target" : "asking"} prices.
            </p>
          )}
          {hasPhotos && (
            <div className="flex flex-col gap-1">
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" checked={useOwnPhotos} onChange={(e) => setUseOwnPhotos(e.target.checked)} className="size-5 accent-accent-solid" />
                Use my photos in the image
              </label>
              <p className="pl-8 text-xs text-muted">
                Cover photos replace catalog art; cards without photos keep catalog art. A small thumbnail of each is sent to
                Kad.my only to draw the image and isn&apos;t stored.
              </p>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title" optional>
              {(p) => <input {...p} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className={inputClass} />}
            </Field>
            <Field label="Contact" optional hint={defaultContact ? undefined : "Tip: save a default in Profile"}>
              {(p) => (
                <input {...p} value={contact} onChange={(e) => setContact(e.target.value)} maxLength={80} placeholder="@handle, phone or link" className={inputClass} />
              )}
            </Field>
          </div>
        </section>

        <section aria-labelledby="cards-heading" className={`${panelClass} flex flex-col`}>
          <h2 id="cards-heading" className="border-b border-line px-4 py-3 text-sm font-semibold">
            Cards in post <span className="font-normal text-muted">({items.length} of {rows.length})</span>
          </h2>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {rows.map((r) => {
              const v = byKey.get(valuationKey(r.variantId, r.condition));
              return (
                <li key={r.id}>
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-surface-2">
                    <input
                      type="checkbox"
                      checked={included.has(r.id)}
                      onChange={() => toggle(r.id)}
                      disabled={!v}
                      className="size-5 shrink-0 accent-accent-solid"
                    />
                    {v && <CardImage src={v.card.imageUrl} name={v.card.name} number={v.card.number} franchiseColor={v.card.franchiseColor} sizes="32px" className="w-8 shrink-0" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{v?.card.name ?? "Unavailable card"}</span>
                      <span className="flex items-center gap-1 truncate text-xs text-muted">
                        {v ? `${v.card.setCode} ${v.card.number} · ` : ""}
                        {r.condition} · ×{r.quantity}
                        {r.tag ? ` · ${r.tag}` : ""}
                        {(r.photoIds?.length ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            {" · "}
                            <CameraIcon size={12} /> {r.photoIds!.length}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="text-sm tabular-nums">
                      {r.priceMyr !== null ? formatMyr(r.priceMyr) : <span className="text-muted">No price</span>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="text-heading" className={`${panelClass} flex flex-col gap-3 p-4`}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="text-heading" className="text-sm font-semibold">
              Post text
            </h2>
            <div className="w-56">
              <Segmented
                label="Format for"
                hideLabel
                value={channel}
                onChange={setChannel}
                options={[
                  { value: "facebook", label: "Facebook" },
                  { value: "whatsapp", label: "WhatsApp" },
                ]}
              />
            </div>
          </div>
          <label htmlFor="post-text" className="sr-only">
            Post text (editable)
          </label>
          <textarea
            id="post-text"
            value={text}
            onChange={(e) => setTextOverride(e.target.value)}
            rows={14}
            className={`${inputClass.replace("h-11", "")} min-h-64 py-3 font-mono text-[13px] leading-relaxed`}
          />
          {textOverride !== null && (
            <p className="text-xs text-muted">
              Edited by you, so option changes won&apos;t update it.{" "}
              <button type="button" onClick={() => setTextOverride(null)} className="font-medium text-accent underline">
                Reset to generated
              </button>
            </p>
          )}
          {kind === "wts" && photoCount > 0 && (
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" checked={attachPhotos} onChange={(e) => setAttachPhotos(e.target.checked)} className="size-5 accent-accent-solid" />
              Also attach my {photoCount} original photo{photoCount === 1 ? "" : "s"} when sharing
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copyText} className={buttonClass("primary", "sm")}>
              <CopyIcon size={18} /> Copy text
            </button>
            {channel === "whatsapp" && (
              <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
                Open in WhatsApp
              </a>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

/** Image preview with its own loading/error state; remounted per render key. */
function Preview({ load, width, height, alt }: { load: () => Promise<Blob>; width: number; height: number; alt: string }) {
  const [state, setState] = useState<{ status: "loading" } | { status: "ready"; url: string } | { status: "error" }>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    loadRef
      .current()
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setState({ status: "ready", url });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [attempt]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-line bg-surface-2" style={{ aspectRatio: `${width} / ${height}` }}>
      {state.status === "ready" && (
        // eslint-disable-next-line @next/next/no-img-element -- rendered PNG blob from our own route
        <img src={state.url} alt={alt} width={width} height={height} className="size-full object-contain" />
      )}
      {state.status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-muted" aria-hidden="true">
          <span className="animate-pulse">Rendering…</span>
        </div>
      )}
      {state.status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-fg-2">
          Couldn&apos;t render this image.
          <button
            type="button"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((a) => a + 1);
            }}
            className={buttonClass("secondary", "sm")}
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
