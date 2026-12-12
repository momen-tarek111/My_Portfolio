import { type ImageAsset, optimized, srcSet } from "@/lib/media/urls";
import { cn } from "@/lib/utils/cn";

/** Cloudinary image with srcset, modern formats (f_auto), lazy loading and intrinsic size to prevent layout shift. */
export function ResponsiveImage({
  asset,
  sizes = "100vw",
  priority,
  className,
}: {
  asset: ImageAsset;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary does the resizing; next/image isn't needed
    <img
      src={optimized(asset.url, Math.min(asset.width || 1200, 1200))}
      srcSet={asset.width ? srcSet(asset) : undefined}
      sizes={sizes}
      width={asset.width || undefined}
      height={asset.height || undefined}
      alt={asset.alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={cn("h-auto max-w-full", className)}
    />
  );
}
