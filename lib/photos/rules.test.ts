import { describe, expect, it } from "vitest";
import { checkDimensions, checkPhotoFile, fitWithin, formatBytes } from "./rules";

describe("photo rules", () => {
  it("scales the long edge down and never up", () => {
    expect(fitWithin(4032, 3024, 2048)).toEqual({ width: 2048, height: 1536 });
    expect(fitWithin(3024, 4032, 480)).toEqual({ width: 360, height: 480 });
    expect(fitWithin(800, 600, 2048)).toEqual({ width: 800, height: 600 });
  });

  it("accepts photos, including HEIC with an empty MIME type", () => {
    expect(checkPhotoFile({ name: "IMG_1.jpg", type: "image/jpeg", size: 3e6 })).toBeNull();
    expect(checkPhotoFile({ name: "IMG_2.HEIC", type: "", size: 2e6 })).toBeNull();
  });

  it("rejects non-images, empty and oversized files", () => {
    expect(checkPhotoFile({ name: "doc.pdf", type: "application/pdf", size: 1e5 })).toMatch(/isn't a photo/);
    expect(checkPhotoFile({ name: "a.jpg", type: "image/jpeg", size: 0 })).toMatch(/empty/);
    expect(checkPhotoFile({ name: "a.jpg", type: "image/jpeg", size: 30 * 1024 * 1024 })).toMatch(/25 MB/);
  });

  it("rejects photos too small to judge condition", () => {
    expect(checkDimensions(300, 200)).not.toBeNull();
    expect(checkDimensions(1200, 1600)).toBeNull();
  });

  it("formats sizes", () => {
    expect(formatBytes(500)).toBe("1 KB");
    expect(formatBytes(2.5 * 1024 * 1024)).toBe("2.5 MB");
  });
});
