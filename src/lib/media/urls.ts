/** Cloudinary delivery helpers. Pure string functions, safe on server and client. */

export type ImageAsset = {
  id: string;
  url: string; // original secure_url from Cloudinary
  width: number;
  height: number;
  alt: string;
  caption?: string;
  format?: string;
};

/** Inserts a transformation segment after /upload/. Non-Cloudinary URLs are returned unchanged. */
export function transformUrl(url: string, transformation: string): string {
  return /\/image\/upload\//.test(url)
    ? url.replace("/image/upload/", `/image/upload/${transformation}/`)
    : url;
}

export const optimized = (url: string, width: number) =>
  transformUrl(url, `f_auto,q_auto,c_limit,w_${width}`);

const WIDTHS = [320, 480, 640, 800, 1200, 1600, 2000];

/** srcset with only widths the original can actually supply (plus the original width itself). */
export function srcSet(asset: Pick<ImageAsset, "url" | "width">): string {
  const widths = WIDTHS.filter((w) => w < asset.width);
  if (!widths.includes(asset.width) && asset.width > 0)
    widths.push(Math.min(asset.width, 2000));
  return widths.map((w) => `${optimized(asset.url, w)} ${w}w`).join(", ");
}

export const thumbUrl = (url: string, size = 320) =>
  transformUrl(url, `f_auto,q_auto,c_fill,g_auto,w_${size},h_${size}`);
