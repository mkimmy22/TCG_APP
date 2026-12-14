"use client";

import { useEffect, useId, useRef, useState } from "react";
import { PhotoError, processPhoto } from "@/lib/photos/process";
import { ACCEPT_ATTR, checkPhotoFile } from "@/lib/photos/rules";
import { savePhoto } from "@/lib/photos/store";
import { usePhotoUrl } from "@/lib/photos/use-photo-url";
import { CameraIcon, ChevronLeftIcon, CloseIcon, ImageIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/styles";

const SLOT_HINTS = ["Front", "Back", "Corners", "Close-up"];

/**
 * Add, order and remove listing photos. Photos are processed (orientation
 * fixed, resized, location data stripped) and saved to the device as soon as
 * they're picked; the parent decides whether to keep them on save.
 */
export function PhotoManager({
  photoIds,
  onChange,
  max,
}: {
  photoIds: string[];
  onChange: (ids: string[]) => void;
  max: number;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [hasCamera, setHasCamera] = useState(false);
  const tipsId = useId();
  const remaining = max - photoIds.length;

  useEffect(() => {
    // Only offer "Take photo" where `capture` opens a camera (phones/tablets).
    const mq = window.matchMedia("(pointer: coarse)");
    const sync = () => setHasCamera(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Read the latest ids inside async work started from an older render.
  const idsRef = useRef(photoIds);
  useEffect(() => {
    idsRef.current = photoIds;
  }, [photoIds]);

  async function addFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const files = [...list];
    const problems: string[] = [];
    const slots = max - idsRef.current.length;
    if (files.length > slots) problems.push(`Only ${max} photos per listing; ${files.length - slots} skipped.`);
    const accepted = files.slice(0, Math.max(0, slots)).filter((f) => {
      const err = checkPhotoFile(f);
      if (err) problems.push(err);
      return !err;
    });
    setErrors(problems);
    setBusy((n) => n + accepted.length);
    for (const file of accepted) {
      try {
        const id = await savePhoto(await processPhoto(file));
        idsRef.current = [...idsRef.current, id];
        onChange(idsRef.current);
      } catch (err) {
        const msg = err instanceof PhotoError ? err.message : err instanceof Error ? err.message : "Couldn't add that photo";
        setErrors((prev) => [...prev, msg.includes("full") ? "Device storage is full. Remove some photos and try again." : msg]);
      } finally {
        setBusy((n) => n - 1);
      }
    }
  }

  function move(index: number, by: -1 | 1) {
    const next = [...photoIds];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">
          Photos <span className="font-normal text-muted">({photoIds.length}/{max})</span>
        </span>
        <span className="text-xs text-muted">First photo is the cover</span>
      </div>

      <ul className="grid grid-cols-4 gap-2" aria-label="Listing photos">
        {photoIds.map((id, i) => (
          <PhotoSlot
            key={id}
            id={id}
            index={i}
            count={photoIds.length}
            onRemove={() => onChange(photoIds.filter((p) => p !== id))}
            onMoveLeft={() => move(i, -1)}
          />
        ))}
        {Array.from({ length: busy }, (_, i) => (
          <li key={`busy-${i}`} className="flex aspect-[3/4] animate-pulse items-center justify-center rounded-lg bg-surface-2 text-xs text-muted">
            Processing…
          </li>
        ))}
        {remaining - busy > 0 &&
          SLOT_HINTS.slice(photoIds.length + busy, 4).map((hint) => (
            <li
              key={hint}
              className="flex aspect-[3/4] items-center justify-center rounded-lg border border-dashed border-line-strong text-xs text-muted"
            >
              {hint}
            </li>
          ))}
      </ul>

      <div className="flex flex-wrap gap-2">
        {hasCamera && (
          <button type="button" onClick={() => cameraRef.current?.click()} disabled={remaining <= 0} className={buttonClass("secondary", "sm")}>
            <CameraIcon size={18} /> Take photo
          </button>
        )}
        <button type="button" onClick={() => uploadRef.current?.click()} disabled={remaining <= 0} className={buttonClass("secondary", "sm")}>
          <ImageIcon size={18} /> {hasCamera ? "Upload" : "Upload photos"}
        </button>
        {/* capture="environment" opens the rear camera directly on phones */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            void addFiles(e.currentTarget.files);
            e.currentTarget.value = "";
          }}
        />
        <input
          ref={uploadRef}
          type="file"
          accept={ACCEPT_ATTR}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="photo-upload"
          onChange={(e) => {
            void addFiles(e.currentTarget.files);
            e.currentTarget.value = "";
          }}
        />
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 text-sm text-loss">
          {errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}

      <details className="rounded-lg bg-surface-2 px-3 py-2 text-sm">
        <summary className="cursor-pointer py-1 font-medium" aria-describedby={tipsId}>
          Photo tips buyers trust
        </summary>
        <ul id={tipsId} className="mt-1 list-disc space-y-1 pb-1 pl-5 text-fg-2">
          <li>Show the actual card: front and back, plus close-ups of corners and edges.</li>
          <li>Use daylight or a bright lamp on a plain dark background; avoid sleeve and toploader glare.</li>
          <li>Photograph any whitening, scratches or dents. Clear flaws mean fewer disputes.</li>
          <li>Never use stock images for the card you&apos;re selling.</li>
          <li>Buyers may ask for a “proof” photo with your name and date on paper; you can add one here.</li>
        </ul>
        <p className="pb-1 pt-2 text-xs text-muted">
          Photos are resized and their location data is removed. They&apos;re stored on this device only until accounts
          arrive, so they aren&apos;t backed up.
        </p>
      </details>
    </div>
  );
}

function PhotoSlot({
  id,
  index,
  count,
  onRemove,
  onMoveLeft,
}: {
  id: string;
  index: number;
  count: number;
  onRemove: () => void;
  onMoveLeft: () => void;
}) {
  const url = usePhotoUrl(id, "thumb");
  const label = index === 0 ? "Cover photo" : `Photo ${index + 1}`;
  return (
    <li className="relative aspect-[3/4] overflow-hidden rounded-lg bg-surface-2">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- local object URL from IndexedDB
        <img src={url} alt={label} className="size-full object-cover" />
      ) : url === null ? (
        <span className="flex size-full items-center justify-center p-1 text-center text-xs text-muted">Missing</span>
      ) : (
        <span className="block size-full animate-pulse" />
      )}
      {index === 0 && (
        <span className="absolute bottom-1 left-1 rounded bg-canvas/85 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
          Cover
        </span>
      )}
      <div className="absolute right-0 top-0 flex">
        {index > 0 && count > 1 && (
          <button
            type="button"
            onClick={onMoveLeft}
            aria-label={`Move ${label.toLowerCase()} earlier`}
            className="flex size-9 items-center justify-center text-fg"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-canvas/85">
              <ChevronLeftIcon size={14} />
            </span>
          </button>
        )}
        <button type="button" onClick={onRemove} aria-label={`Remove ${label.toLowerCase()}`} className="flex size-9 items-center justify-center text-fg">
          <span className="flex size-6 items-center justify-center rounded-full bg-canvas/85">
            <CloseIcon size={14} />
          </span>
        </button>
      </div>
    </li>
  );
}
