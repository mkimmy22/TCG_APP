import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { catalog, market } from "@/lib/data";
import { PostImage } from "@/components/post-templates/post-image";
import { buildPostItem } from "@/lib/posts/build";
import { loadImages } from "@/lib/posts/images";
import { capacity, paginate, postTotal, showsSampleMarket } from "@/lib/posts/layout";
import { MAX_POST_BODY_BYTES, parseInlinePhotos } from "@/lib/posts/inline-photos";
import { decodePostRequest, InvalidPostRequestError, MAX_POST_ITEMS } from "@/lib/posts/payload";
import { KIND_LABEL, POST_SIZES, type PostItem } from "@/lib/posts/types";
import { valuationKey } from "@/lib/user-data/valuation";
import { toCardSlim } from "@/types/catalog";

type Font = { name: string; data: ArrayBuffer; weight: 400 | 600 | 700 | 500; style: "normal" };
let fontsPromise: Promise<Font[]> | null = null;

function loadFonts(): Promise<Font[]> {
  fontsPromise ??= Promise.all(
    (
      [
        ["Geist", "Geist-Regular.ttf", 400],
        ["Geist", "Geist-SemiBold.ttf", 600],
        ["Geist", "Geist-Bold.ttf", 700],
        ["Geist Mono", "GeistMono-Medium.ttf", 500],
      ] as const
    ).map(async ([name, file, weight]) => {
      const buf = await readFile(path.join(process.cwd(), "assets/fonts", file));
      return { name, weight, style: "normal" as const, data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer };
    }),
  ).catch((err: unknown) => {
    fontsPromise = null; // allow a retry on the next request
    throw err;
  });
  return fontsPromise;
}

function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

/**
 * GET /api/posts/image?d=<encoded post>&page=<0-based>[&download=1]
 * Renders one page of a WTB/WTS post as PNG. Card names, art and market
 * references are resolved here from the repositories; only ids, quantities
 * and the user's own prices come from the request.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  return render(url.searchParams.get("d"), url.searchParams.get("page") ?? "0", url.searchParams.get("download") === "1", new Map());
}

/**
 * POST { d, page, download?, photos?: { [itemIndex]: "data:image/jpeg;base64,…" } }
 * Same as GET, plus the seller's own photo thumbnails (WTS), which exist
 * only on their device. Photos are validated and replace catalog art.
 */
export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_POST_BODY_BYTES) return badRequest("Request too large");
  let body: { d?: unknown; page?: unknown; download?: unknown; photos?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequest("Body must be JSON");
  }
  const encoded = typeof body.d === "string" ? body.d : null;
  // Item count is checked again after decoding; MAX bounds the work here.
  const photos = parseInlinePhotos(body.photos, MAX_POST_ITEMS);
  return render(encoded, String(body.page ?? "0"), body.download === true, photos);
}

async function render(encoded: string | null, pageParam: string, download: boolean, photos: Map<number, string>) {
  if (!encoded || encoded.length > 8000) return badRequest("Missing or oversized post");

  let req;
  try {
    req = decodePostRequest(encoded);
  } catch (err) {
    if (err instanceof InvalidPostRequestError) return badRequest(err.message);
    throw err;
  }
  const { options } = req;

  const resolved = new Map((await catalog.getVariants([...new Set(req.items.map((i) => i.variantId))])).map((r) => [r.variant.id, r]));
  const known = req.items.map((item, index) => ({ item, index })).filter(({ item }) => resolved.has(item.variantId));
  const summaries = new Map(
    (await market.getSummaries(known.map(({ item }) => ({ variantId: item.variantId, condition: item.condition })))).map((s) => [
      valuationKey(s.variantId, s.condition),
      s,
    ]),
  );

  const inline = new Map<string, string>();
  const items: PostItem[] = known.map(({ item: i, index }) => {
    const hit = resolved.get(i.variantId)!;
    const built = buildPostItem({
      key: `${index}`,
      card: toCardSlim(hit.card),
      language: hit.variant.language,
      variantLabel: hit.variant.label,
      summary: summaries.get(valuationKey(i.variantId, i.condition)) ?? null,
      condition: i.condition,
      quantity: i.quantity,
      priceMyr: i.priceMyr,
    });
    built.reserved = i.reserved;
    built.negotiable = i.negotiable;
    const photo = photos.get(index);
    if (photo) {
      // Seller photo replaces catalog art; a private key keeps it out of the URL fetcher.
      built.imageUrl = `inline:${index}`;
      inline.set(built.imageUrl, photo);
    }
    return built;
  });

  const pages = paginate(items, options.template, options.size);
  const pageIndex = Number(pageParam);
  if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= pages.length) return badRequest("Page out of range");
  const page = pages[pageIndex];

  const pageItems = [...page.heroes, ...page.items];
  const [fonts, images] = await Promise.all([
    loadFonts(),
    loadImages(pageItems.map((i) => (i.imageUrl && !inline.has(i.imageUrl) ? i.imageUrl : null))),
  ]);
  for (const [key, uri] of inline) images.set(key, uri);
  const { width, height } = POST_SIZES[options.size];
  const fitCount = page.layout === "showcase" ? 0 : pages.length > 1 ? capacity(page.layout, options.size) : page.items.length;

  const headers: Record<string, string> = { "Cache-Control": "private, max-age=300" };
  if (download) {
    const suffix = pages.length > 1 ? `-${pageIndex + 1}of${pages.length}` : "";
    headers["Content-Disposition"] = `attachment; filename="kad-${KIND_LABEL[options.kind].toLowerCase()}-${options.size}${suffix}.png"`;
  }

  // Render fully before responding: ImageResponse streams lazily, and a
  // template error mid-stream would otherwise drop the connection.
  const image = new ImageResponse(
    (
      <PostImage
        options={options}
        page={page}
        pageIndex={pageIndex}
        pageCount={pages.length}
        allItems={items}
        total={postTotal(items, options.priceMode)}
        showSampleNote={showsSampleMarket(items, options.priceMode)}
        images={images}
        fitCount={fitCount}
        generatedAt={new Date()}
      />
    ),
    { width, height, fonts },
  );
  try {
    const png = await image.arrayBuffer();
    return new Response(png, { headers: { ...headers, "Content-Type": "image/png" } });
  } catch (err) {
    console.error("Post image render failed", err);
    return Response.json({ error: "Could not render this post image" }, { status: 500 });
  }
}
