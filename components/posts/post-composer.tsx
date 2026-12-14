"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PurchaseList, PurchaseListEntry } from "@/types/user-data";
import type { ValuationItem } from "@/app/api/market/valuations/route";
import { formatMyr } from "@/lib/format";
import { buildPostItem, sortByPriority } from "@/lib/posts/build";
import { paginate, showsSampleMarket } from "@/lib/posts/layout";
import { encodePostRequest } from "@/lib/posts/payload";
import { generatePostText } from "@/lib/posts/text";
import {
  KIND_LABEL,
  POST_SIZES,
  POST_TEMPLATES,
  type PostItem,
  type PostOptions,
  type PostSize,
  type PostTemplate,
  type PriceMode,
  type TextChannel,
} from "@/lib/posts/types";
import { useUserData } from "@/lib/user-data/store";
import { useValuations } from "@/lib/user-data/use-valuations";
import { valuationKey } from "@/lib/user-data/valuation";
import { CardImage } from "@/components/cards/card-image";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { AlertIcon, ChevronLeftIcon, ChevronRightIcon, CopyIcon, DownloadIcon, ListIcon, ShareIcon } from "@/components/ui/icons";
import { Segmented } from "@/components/ui/segmented";
import { buttonClass, inputClass, panelClass } from "@/components/ui/styles";

const SHORT_PRICE_LABEL: Record<PriceMode, string> = { own: "Target", market: "Market", both: "Both", none: "None" };

/** Loads the list from the guest store, then hands off to the composer. */
export function PurchasePostComposer({ listId }: { listId: string }) {
  const data = useUserData();
  const list = data?.purchaseLists.find((l) => l.id === listId) ?? null;
  const entries = useMemo(
    () => (data ? sortByPriority(data.purchaseListEntries.filter((e) => e.listId === listId)) : null),
    [data, listId],
  );
  const keys = useMemo(() => entries?.map((e) => ({ variantId: e.variantId, condition: e.condition })) ?? null, [entries]);
  const valuations = useValuations(keys);

  if (data === null) return <ComposerSkeleton />;
  if (!list || !entries) {
    return (
      <EmptyState
        icon={<ListIcon />}
        title="List not found"
        actions={
          <Link href="/lists" className={buttonClass("secondary")}>
            Back to My Lists
          </Link>
        }
      >
        This list may have been deleted, or it was created in another browser. Lists are stored on this device until
        accounts arrive.
      </EmptyState>
    );
  }
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<ListIcon />}
        title="This list is empty"
        actions={
          <Link href="/explore" className={buttonClass("primary")}>
            Find cards
          </Link>
        }
      >
        Add cards to “{list.name}” with “Want to buy” on any card, then come back to create a post.
      </EmptyState>
    );
  }
  if (valuations.status === "loading") return <ComposerSkeleton />;
  if (valuations.status === "error") {
    return (
      <EmptyState
        icon={<AlertIcon />}
        title="Couldn't load card details"
        actions={
          <button type="button" onClick={valuations.retry} className={buttonClass("primary")}>
            Try again
          </button>
        }
      >
        {valuations.message}
      </EmptyState>
    );
  }

  const byKey = new Map(valuations.data.items.map((i) => [i.key, i]));
  return <Composer list={list} entries={entries} byKey={byKey} defaultContact={data.preferences.contactHandle} />;
}

function ComposerSkeleton() {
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

type Status = { tone: "ok" | "error"; text: string } | null;

function Composer({
  list,
  entries,
  byKey,
  defaultContact,
}: {
  list: PurchaseList;
  entries: PurchaseListEntry[];
  byKey: Map<string, ValuationItem>;
  defaultContact: string;
}) {
  const hasOwnPrices = entries.some((e) => e.targetPriceMyr !== null);
  const [template, setTemplate] = useState<PostTemplate>("grid");
  const [size, setSize] = useState<PostSize>("portrait");
  const [priceMode, setPriceMode] = useState<PriceMode>(hasOwnPrices ? "own" : "none");
  const [title, setTitle] = useState(list.name);
  const [contact, setContact] = useState(defaultContact);
  const [channel, setChannel] = useState<TextChannel>("facebook");
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set());
  const [textOverride, setTextOverride] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<Status>(null);

  const included = useMemo(
    () => entries.filter((e) => !excluded.has(e.id) && byKey.has(valuationKey(e.variantId, e.condition))),
    [entries, excluded, byKey],
  );
  const items: PostItem[] = useMemo(
    () =>
      included.map((e) => {
        const v = byKey.get(valuationKey(e.variantId, e.condition))!;
        return buildPostItem({
          key: e.id,
          card: v.card,
          language: v.language,
          variantLabel: v.variantLabel,
          summary: v.summary,
          condition: e.condition,
          quantity: e.quantity,
          priceMyr: e.targetPriceMyr,
          priority: e.priority,
        });
      }),
    [included, byKey],
  );

  const options: PostOptions = { kind: "wtb", template, size, priceMode, title, contact };
  const generated = generatePostText(items, options, channel);
  const text = textOverride ?? generated;

  // Text fields are debounced so typing doesn't re-render images per keystroke.
  const debouncedTitle = useDebounced(title, 400);
  const debouncedContact = useDebounced(contact, 400);
  const encoded = useMemo(
    () =>
      encodePostRequest({
        options: { kind: "wtb", template, size, priceMode, title: debouncedTitle, contact: debouncedContact },
        items: included.map((e) => ({ variantId: e.variantId, condition: e.condition, quantity: e.quantity, priceMyr: e.targetPriceMyr })),
      }),
    [template, size, priceMode, debouncedTitle, debouncedContact, included],
  );

  const pageCount = paginate(items, template, size).length;
  const current = Math.min(page, pageCount - 1);
  const srcFor = (p: number, download = false) => `/api/posts/image?d=${encoded}&page=${p}${download ? "&download=1" : ""}`;
  const src = srcFor(current);
  const { width, height } = POST_SIZES[size];
  const sampleShown = showsSampleMarket(items, priceMode);

  function toggle(id: string) {
    setExcluded((prev) => {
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

  // Share needs a user gesture that some browsers (Safari) expire while we
  // fetch images, so rendered files are cached per payload for a second tap.
  const filesCache = useRef<{ encoded: string; files: File[] } | null>(null);
  async function share() {
    const canShareFiles = typeof navigator.canShare === "function";
    if (!navigator.share) {
      await copyText();
      setStatus({ tone: "error", text: "Sharing isn't supported in this browser. Text copied; download the image to post it." });
      return;
    }
    try {
      let files = filesCache.current?.encoded === encoded ? filesCache.current.files : null;
      if (!files && canShareFiles) {
        setStatus({ tone: "ok", text: "Preparing images…" });
        files = await Promise.all(
          Array.from({ length: pageCount }, async (_, p) => {
            const res = await fetch(srcFor(p));
            if (!res.ok) throw new Error("render");
            return new File([await res.blob()], `kad-wtb-${p + 1}.png`, { type: "image/png" });
          }),
        );
        filesCache.current = { encoded, files };
      }
      if (files && navigator.canShare({ files })) await navigator.share({ files, text });
      else await navigator.share({ text });
      setStatus(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return setStatus(null);
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        return setStatus({ tone: "ok", text: "Images are ready. Tap Share again." });
      }
      setStatus({ tone: "error", text: "Couldn't share. Try downloading the image instead." });
    }
  }

  function downloadAll() {
    // Staggered so browsers don't drop simultaneous downloads.
    for (let p = 0; p < pageCount; p++) {
      setTimeout(() => {
        const a = document.createElement("a");
        a.href = srcFor(p, true);
        a.download = "";
        document.body.append(a);
        a.click();
        a.remove();
      }, p * 400);
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Preview */}
      <section aria-label="Image preview" className="flex flex-col gap-3 lg:sticky lg:top-6">
        <Preview key={src} src={src} width={width} height={height} alt={`${KIND_LABEL.wtb} post image, page ${current + 1} of ${pageCount}`} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1" aria-label="Pages">
            {pageCount > 1 && (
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
            )}
            {pageCount === 1 && <span className="text-sm text-muted">1 image</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={srcFor(current, true)} download className={buttonClass("secondary", "sm")}>
              <DownloadIcon size={18} /> {pageCount > 1 ? "This image" : "Download PNG"}
            </a>
            {pageCount > 1 && (
              <button type="button" onClick={downloadAll} className={buttonClass("secondary", "sm")}>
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

      {/* Options + text */}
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
            options={(Object.keys(SHORT_PRICE_LABEL) as PriceMode[]).map((m) => ({ value: m, label: SHORT_PRICE_LABEL[m] }))}
          />
          {!hasOwnPrices && priceMode !== "market" && priceMode !== "none" && (
            <p className="-mt-2 text-xs text-muted">No target prices set yet, so cards show “Open to offers”. Edit cards on your list to add targets.</p>
          )}
          {sampleShown && (
            <p className="-mt-1 flex gap-2 rounded-lg bg-warn-bg p-3 text-xs text-warn-fg">
              <AlertIcon size={16} className="shrink-0" />
              Market references are illustrative sample data, not real prices. The post will say so. For real posts, use
              your target prices.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title" optional>
              {(p) => <input {...p} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className={inputClass} />}
            </Field>
            <Field
              label="Contact"
              optional
              hint={defaultContact ? undefined : "Tip: save a default in Profile"}
            >
              {(p) => (
                <input
                  {...p}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  maxLength={80}
                  placeholder="@handle, phone or link"
                  className={inputClass}
                />
              )}
            </Field>
          </div>
        </section>

        <section aria-labelledby="cards-heading" className={`${panelClass} flex flex-col`}>
          <h2 id="cards-heading" className="border-b border-line px-4 py-3 text-sm font-semibold">
            Cards in post <span className="font-normal text-muted">({items.length} of {entries.length})</span>
          </h2>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {entries.map((e) => {
              const v = byKey.get(valuationKey(e.variantId, e.condition));
              return (
                <li key={e.id}>
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-surface-2">
                    <input
                      type="checkbox"
                      checked={!excluded.has(e.id)}
                      onChange={() => toggle(e.id)}
                      disabled={!v}
                      className="size-5 shrink-0 accent-accent-solid"
                    />
                    {v && <CardImage src={v.card.imageUrl} name={v.card.name} number={v.card.number} franchiseColor={v.card.franchiseColor} sizes="32px" className="w-8 shrink-0" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{v?.card.name ?? "Unavailable card"}</span>
                      <span className="block truncate text-xs text-muted">
                        {v ? `${v.card.setCode} ${v.card.number} · ` : ""}
                        {e.condition} · ×{e.quantity}
                        {e.priority === "high" ? " · High priority" : ""}
                      </span>
                    </span>
                    <span className="text-sm tabular-nums">{e.targetPriceMyr !== null ? formatMyr(e.targetPriceMyr) : <span className="text-muted">No target</span>}</span>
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
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copyText} className={buttonClass("primary", "sm")}>
              <CopyIcon size={18} /> Copy text
            </button>
            {channel === "whatsapp" && (
              <a
                href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass("secondary", "sm")}
              >
                Open in WhatsApp
              </a>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

/** Image preview with its own loading/error state; remounted per src via key. */
function Preview({ src, width, height, alt }: { src: string; width: number; height: number; alt: string }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  return (
    <div className="relative overflow-hidden rounded-xl border border-line bg-surface-2" style={{ aspectRatio: `${width} / ${height}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- dynamic PNG from our own route; next/image adds nothing here */}
      <img
        src={attempt ? `${src}&r=${attempt}` : src}
        alt={alt}
        width={width}
        height={height}
        onLoad={() => setState("ready")}
        onError={() => setState("error")}
        className={`size-full object-contain transition-opacity ${state === "ready" ? "opacity-100" : "opacity-0"}`}
      />
      {state === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-muted" aria-hidden="true">
          <span className="animate-pulse">Rendering…</span>
        </div>
      )}
      {state === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-fg-2">
          Couldn&apos;t render this image.
          <button
            type="button"
            onClick={() => {
              setState("loading");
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
