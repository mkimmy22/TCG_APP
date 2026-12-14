import { checkDimensions, fitWithin, PHOTO_LIMITS } from "./rules";

/**
 * Browser-side photo processing, run before anything is stored:
 * - decodes with EXIF orientation applied (phone photos are often stored sideways)
 * - downscales to 2048px (full) and 480px (thumbnail)
 * - re-encodes as JPEG, which drops all metadata, including GPS location
 */

export interface ProcessedPhoto {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
}

export class PhotoError extends Error {}

type Source = { image: CanvasImageSource; width: number; height: number; close: () => void };

async function decode(file: Blob): Promise<Source> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { image: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      // Fall through: some browsers decode more formats via <img> (e.g. HEIC in Safari).
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    // <img> applies EXIF orientation by default (CSS image-orientation: from-image).
    return { image: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new PhotoError(
      "This photo format can't be opened in this browser. On iPhone, choose “Most Compatible” in Settings › Camera › Formats, or upload a JPEG.",
    );
  }
}

function encode(src: Source, maxEdge: number, quality: number): Promise<Blob> {
  const { width, height } = fitWithin(src.width, src.height, maxEdge);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (!g) throw new PhotoError("Couldn't process the photo");
  // JPEG has no transparency; PNG screenshots would otherwise turn black.
  g.fillStyle = "white";
  g.fillRect(0, 0, width, height);
  g.imageSmoothingQuality = "high";
  g.drawImage(src.image, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new PhotoError("Couldn't process the photo"))), "image/jpeg", quality),
  );
}

export async function processPhoto(file: Blob): Promise<ProcessedPhoto> {
  const src = await decode(file);
  try {
    const tooSmall = checkDimensions(src.width, src.height);
    if (tooSmall) throw new PhotoError(tooSmall);
    const full = await encode(src, PHOTO_LIMITS.fullEdge, PHOTO_LIMITS.fullQuality);
    const thumb = await encode(src, PHOTO_LIMITS.thumbEdge, PHOTO_LIMITS.thumbQuality);
    const size = fitWithin(src.width, src.height, PHOTO_LIMITS.fullEdge);
    return { full, thumb, ...size };
  } finally {
    src.close();
  }
}
