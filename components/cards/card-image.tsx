"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * Card art with a typographic placeholder when no image exists or it fails
 * to load (catalog imports without licensed art, offline, etc.).
 */
export function CardImage({
  src,
  name,
  number,
  franchiseColor,
  sizes,
  priority,
  className = "",
}: {
  src: string | null;
  name: string;
  number: string;
  franchiseColor: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = src && !failed;

  return (
    <div className={`@container relative aspect-[63/88] overflow-hidden rounded-[4.5%/3.2%] bg-surface-2 ${className}`}>
      {showImage ? (
        <Image
          src={src}
          alt={`${name} ${number}`}
          fill
          sizes={sizes}
          priority={priority}
          onError={() => setFailed(true)}
          className="object-cover"
        />
      ) : (
        <div
          role="img"
          aria-label={`${name} ${number} (no image)`}
          className="absolute inset-[5%] flex flex-col justify-between rounded-[3%] border-2 p-[8%]"
          style={{ borderColor: franchiseColor }}
        >
          <span className="h-1 w-1/3 rounded-full" style={{ background: franchiseColor }} />
          <span className="hidden text-[clamp(11px,9cqw,16px)] leading-tight font-semibold text-fg-2 @min-[96px]:line-clamp-3">
            {name}
          </span>
          <span className="hidden truncate font-mono text-[10px] text-muted @min-[64px]:block">{number}</span>
        </div>
      )}
    </div>
  );
}
