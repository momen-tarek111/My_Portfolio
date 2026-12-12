import { type ImageAsset, transformUrl } from "@/lib/media/urls";
import { cn } from "@/lib/utils/cn";

const W = [400, 640, 800];
const crop = (url: string, w: number) =>
  transformUrl(url, `f_auto,q_auto,c_fill,g_face,ar_4:5,w_${w}`);

/** 4:5 portrait, cropped around the face by Cloudinary, framed with the site's accent colors. */
export function ProfilePhoto({
  asset,
  fallbackAlt,
  priority,
  className,
}: {
  asset: ImageAsset;
  fallbackAlt: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <figure className={cn("relative mx-auto w-full max-w-[17rem] lg:mx-0", className)}>
      <span
        aria-hidden="true"
        className="from-accent/30 to-accent-2/30 absolute -inset-3 -z-10 rounded-[1.5rem] bg-gradient-to-br blur-2xl"
      />
      <div className="border-line bg-code shadow-2 relative overflow-hidden rounded-2xl border p-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary does the resizing */}
        <img
          src={crop(asset.url, 640)}
          srcSet={W.map((w) => `${crop(asset.url, w)} ${w}w`).join(", ")}
          sizes="(min-width: 1024px) 272px, 70vw"
          width={640}
          height={800}
          alt={asset.alt || fallbackAlt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : undefined}
          className="aspect-[4/5] w-full rounded-xl object-cover"
        />
        <span
          aria-hidden="true"
          className="from-accent to-accent-2 absolute inset-x-6 bottom-0 h-0.5 rounded-full bg-gradient-to-r"
        />
      </div>
      {["top-0 left-0 border-t-2 border-l-2 rounded-tl-2xl", "right-0 bottom-0 border-r-2 border-b-2 rounded-br-2xl"].map(
        (c) => (
          <span
            key={c}
            aria-hidden="true"
            className={`border-accent absolute -m-1.5 h-6 w-6 ${c}`}
          />
        ),
      )}
    </figure>
  );
}
