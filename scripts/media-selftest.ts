/** Offline checks for media and resume handling (no Cloudinary, Mongo or Next needed). Run: npm run test:media */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  CloudinaryError,
  destroyImage,
  signParams,
  uploadImage,
  type CloudinaryConfig,
} from "../src/lib/media/cloudinary";
import {
  MAX_UPLOAD_BYTES,
  escapeRegex,
  formatBytes,
  sanitizeFilename,
  sniffFileType,
} from "../src/lib/media/sniff";
import {
  MAX_RESUME_VERSIONS,
  processImageUpload,
  processResumeUpload,
  type ImageDeps,
  type ResumeDeps,
} from "../src/lib/media/upload";
import { srcSet, thumbUrl, transformUrl, optimized } from "../src/lib/media/urls";

let passed = 0;
const t = async (name: string, fn: () => unknown) => {
  await fn();
  passed++;
  console.log("  ok  ", name);
};
const pad = (head: number[] | string, len = 64) => {
  const b = new Uint8Array(len);
  const h = typeof head === "string" ? [...head].map((c) => c.charCodeAt(0)) : head;
  b.set(h);
  return b;
};
const PNG = pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPG = pad([0xff, 0xd8, 0xff, 0xe0]);
const GIF = pad("GIF89a");
const WEBP = (() => {
  const b = pad("RIFF");
  b.set(
    [..."WEBP"].map((c) => c.charCodeAt(0)),
    8,
  );
  return b;
})();
const PDF = pad("%PDF-1.7\n");
const SVG = pad(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
  100,
);
const file = (bytes: Uint8Array, name: string, type = "application/octet-stream") =>
  new File([bytes as BlobPart], name, { type });
const form = (o: Record<string, string | File>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const cfg: CloudinaryConfig = {
  cloudName: "demo",
  apiKey: "key123",
  apiSecret: "s3cr3t-value",
};
const UP = {
  publicId: "portfolio/a_x1",
  url: "https://res.cloudinary.com/demo/image/upload/v1/portfolio/a_x1.png",
  width: 1200,
  height: 800,
  format: "png",
  bytes: 5000,
};

async function main() {
  console.log("File type detection");
  await t("recognizes PNG, JPEG, GIF, WebP and PDF by their bytes", () => {
    assert.deepEqual(sniffFileType(PNG), {
      kind: "image",
      mime: "image/png",
      ext: "png",
    });
    assert.equal(sniffFileType(JPG)?.mime, "image/jpeg");
    assert.equal(sniffFileType(GIF)?.mime, "image/gif");
    assert.equal(sniffFileType(pad("GIF87a"))?.mime, "image/gif");
    assert.equal(sniffFileType(WEBP)?.mime, "image/webp");
    assert.equal(sniffFileType(PDF)?.kind, "pdf");
  });
  await t("refuses SVG, HTML, executables, archives, text and tiny files", () => {
    for (const bad of [
      SVG,
      pad("<!doctype html><script>"),
      pad("MZ"),
      pad([0x50, 0x4b, 0x03, 0x04]),
      pad("hello world, I am text"),
      pad([0x7f, 0x45, 0x4c, 0x46]),
      new Uint8Array(4),
      new Uint8Array(0),
    ])
      assert.equal(sniffFileType(bad), null);
  });
  await t("RIFF that is not WebP (e.g. WAV) is refused", () => {
    const wav = pad("RIFF");
    wav.set(
      [..."WAVE"].map((c) => c.charCodeAt(0)),
      8,
    );
    assert.equal(sniffFileType(wav), null);
  });

  console.log("Filenames and helpers");
  await t("sanitizeFilename strips paths, odd characters and over-long names", () => {
    assert.equal(sanitizeFilename("../../etc/passwd"), "passwd");
    assert.equal(sanitizeFilename("C:\\Users\\me\\photo.PNG"), "photo.png");
    assert.equal(sanitizeFilename("My Résumé (final).PDF"), "My-Resume-final.pdf");
    assert.equal(sanitizeFilename("....", "fallback.bin"), "fallback.bin");
    assert.equal(sanitizeFilename('a"b;c<d>.png'), "abcd.png");
    assert.ok(sanitizeFilename("x".repeat(500) + ".jpg").length <= 90);
    assert.ok(!/[\r\n"\\/]/.test(sanitizeFilename('evil"\r\nInjected: header.pdf')));
  });
  await t("escapeRegex neutralizes regex metacharacters in search terms", () => {
    assert.equal(new RegExp(escapeRegex("a.b*(c)")).test("a.b*(c)"), true);
    assert.equal(new RegExp(escapeRegex("a.b")).test("axb"), false);
    assert.equal(new RegExp(escapeRegex(".*")).test("anything"), false);
  });
  await t("formatBytes", () => {
    assert.equal(formatBytes(512), "512 B");
    assert.equal(formatBytes(2048), "2 KB");
    assert.equal(formatBytes(3 * 1048576), "3.0 MB");
  });

  console.log("Delivery URLs");
  const base = "https://res.cloudinary.com/demo/image/upload/v1/portfolio/a.png";
  await t("transformUrl inserts the transformation after /upload/", () => {
    assert.equal(
      optimized(base, 800),
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_800/v1/portfolio/a.png",
    );
    assert.ok(thumbUrl(base).includes("c_fill,g_auto,w_320,h_320"));
    assert.equal(
      transformUrl("https://example.com/x.png", "w_1"),
      "https://example.com/x.png",
    );
  });
  await t("srcSet only offers widths the original can supply", () => {
    const wide = srcSet({ url: base, width: 1800 }).split(", ");
    assert.ok(
      wide.some((x) => x.endsWith(" 1600w")) && wide.some((x) => x.endsWith(" 1800w")),
    );
    assert.ok(!wide.some((x) => x.endsWith(" 2000w")));
    assert.equal(srcSet({ url: base, width: 300 }).split(", ").length, 1);
    assert.ok(srcSet({ url: base, width: 300 }).endsWith(" 300w"));
  });

  console.log("Cloudinary requests");
  await t("signature matches Cloudinary's documented example", () => {
    assert.equal(
      signParams(
        {
          eager: "w_400,h_300,c_pad|w_260,h_200,c_crop",
          public_id: "sample_image",
          timestamp: 1315060510,
        },
        "abcd",
      ),
      "bfd09f95f331f558cbd1320e67aa8d488770583e",
    );
  });
  await t("signParams sorts keys and drops empty values", () => {
    const a = signParams({ b: 2, a: 1, c: "", d: undefined }, "k");
    assert.equal(a, createHash("sha1").update("a=1&b=2k").digest("hex"));
  });
  await t(
    "uploadImage sends a signed request and never sends the API secret",
    async () => {
      let seen: { url: string; form: FormData } | null = null;
      const fake = (async (url: string, init: RequestInit) => {
        seen = { url, form: init.body as FormData };
        return new Response(
          JSON.stringify({
            public_id: UP.publicId,
            secure_url: UP.url,
            width: 1200,
            height: 800,
            format: "png",
            bytes: 5000,
          }),
          { status: 200 },
        );
      }) as unknown as typeof fetch;
      const r = await uploadImage(
        cfg,
        { data: PNG, filename: "a.png", mime: "image/png" },
        "portfolio",
        fake,
      );
      assert.equal(r.publicId, UP.publicId);
      assert.equal(seen!.url, "https://api.cloudinary.com/v1_1/demo/image/upload");
      const f = seen!.form;
      assert.equal(f.get("api_key"), "key123");
      assert.equal(f.get("allowed_formats"), "png,jpg,jpeg,webp,gif");
      assert.ok(f.get("file") instanceof Blob);
      const signed = {
        allowed_formats: f.get("allowed_formats"),
        folder: f.get("folder"),
        timestamp: f.get("timestamp"),
        unique_filename: f.get("unique_filename"),
        use_filename: f.get("use_filename"),
      } as Record<string, string>;
      assert.equal(f.get("signature"), signParams(signed, cfg.apiSecret));
      for (const [, v] of f.entries())
        assert.ok(
          typeof v !== "string" || !v.includes(cfg.apiSecret),
          "secret leaked into the request",
        );
      assert.equal(f.get("api_secret"), null);
    },
  );
  await t(
    "uploadImage turns Cloudinary errors, network failures and bad responses into CloudinaryError",
    async () => {
      const mk = (res: () => Response | Promise<Response>) =>
        (async () => res()) as unknown as typeof fetch;
      const up = (f: typeof fetch) =>
        uploadImage(cfg, { data: PNG, filename: "a.png", mime: "image/png" }, "p", f);
      await assert.rejects(
        up(
          mk(
            () =>
              new Response(JSON.stringify({ error: { message: "Invalid Signature" } }), {
                status: 401,
              }),
          ),
        ),
        (e: Error) =>
          e instanceof CloudinaryError && e.message.includes("Invalid Signature"),
      );
      await assert.rejects(
        up((async () => {
          throw new Error("ECONNREFUSED");
        }) as unknown as typeof fetch),
        (e: Error) => e instanceof CloudinaryError && e.message.includes("reach"),
      );
      await assert.rejects(
        up(mk(() => new Response("not json", { status: 200 }))),
        CloudinaryError,
      );
      await assert.rejects(
        up(
          mk(
            () =>
              new Response(
                JSON.stringify({ public_id: "x", secure_url: "http://insecure/x.png" }),
                { status: 200 },
              ),
          ),
        ),
        CloudinaryError,
      );
    },
  );
  await t("destroyImage accepts ok and not found, rejects anything else", async () => {
    const mk = (body: unknown, status = 200) =>
      (async () =>
        new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
    assert.equal(await destroyImage(cfg, "a", mk({ result: "ok" })), "ok");
    assert.equal(await destroyImage(cfg, "a", mk({ result: "not found" })), "not found");
    await assert.rejects(
      destroyImage(cfg, "a", mk({ result: "error" })),
      CloudinaryError,
    );
  });

  console.log("Image upload decisions");
  const calls = {
    upload: 0,
    save: 0,
    discard: [] as string[],
    lastUpload: null as null | { filename: string; mime: string },
    lastSave: null as null | { alt: string; caption?: string },
  };
  const deps = (over: Partial<ImageDeps> = {}): ImageDeps => ({
    cloudinary: cfg,
    dbReady: true,
    upload: async (_c, f) => {
      calls.upload++;
      calls.lastUpload = { filename: f.filename, mime: f.mime };
      return UP;
    },
    save: async (a) => {
      calls.save++;
      calls.lastSave = { alt: a.alt, caption: a.caption };
      return { id: "507f1f77bcf86cd799439011" };
    },
    discard: async (_c, id) => {
      calls.discard.push(id);
    },
    ...over,
  });
  const reset = () => {
    calls.upload = calls.save = 0;
    calls.discard = [];
  };
  await t(
    "rejects when Cloudinary isn't configured (503) before reading anything",
    async () => {
      assert.equal(
        (await processImageUpload(form({}), deps({ cloudinary: null }))).status,
        503,
      );
    },
  );
  await t("rejects a missing file (400) and an empty file (400)", async () => {
    assert.equal((await processImageUpload(form({ alt: "x" }), deps())).status, 400);
    assert.equal(
      (
        await processImageUpload(
          form({ file: file(new Uint8Array(0), "a.png"), alt: "x" }),
          deps(),
        )
      ).status,
      400,
    );
  });
  await t("rejects files over the size limit (413)", async () => {
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(PNG);
    reset();
    assert.equal(
      (await processImageUpload(form({ file: file(big, "big.png"), alt: "x" }), deps()))
        .status,
      413,
    );
    assert.equal(calls.upload, 0);
  });
  await t("requires alt text", async () => {
    const r = await processImageUpload(
      form({ file: file(PNG, "a.png"), alt: "   " }),
      deps(),
    );
    assert.equal(r.status, 400);
    assert.match(String(r.body.error), /alt/i);
  });
  await t(
    "rejects SVG and a PDF even when the name and MIME type claim to be an image",
    async () => {
      reset();
      assert.equal(
        (
          await processImageUpload(
            form({ file: file(SVG, "logo.png", "image/png"), alt: "x" }),
            deps(),
          )
        ).status,
        400,
      );
      assert.equal(
        (
          await processImageUpload(
            form({ file: file(PDF, "cv.jpg", "image/jpeg"), alt: "x" }),
            deps(),
          )
        ).status,
        400,
      );
      assert.equal(calls.upload, 0, "nothing reached Cloudinary");
    },
  );
  await t(
    "uploads a valid image using the detected type and a sanitized name",
    async () => {
      reset();
      const r = await processImageUpload(
        form({
          file: file(PNG, "../../My Shot!.JPG", "text/html"),
          alt: " A dashboard ",
          caption: "Overview",
        }),
        deps(),
      );
      assert.equal(r.status, 201);
      assert.equal(r.body.id, "507f1f77bcf86cd799439011");
      assert.deepEqual(calls.lastUpload, { filename: "My-Shot.jpg", mime: "image/png" });
      assert.deepEqual(calls.lastSave, { alt: "A dashboard", caption: "Overview" });
    },
  );
  await t(
    "a database that isn't configured is refused after validation, without uploading",
    async () => {
      reset();
      assert.equal(
        (
          await processImageUpload(
            form({ file: file(PNG, "a.png"), alt: "x" }),
            deps({ dbReady: false }),
          )
        ).status,
        503,
      );
      assert.equal(calls.upload, 0);
    },
  );
  await t("Cloudinary failure -> 502 and nothing saved", async () => {
    reset();
    const r = await processImageUpload(
      form({ file: file(PNG, "a.png"), alt: "x" }),
      deps({
        upload: async () => {
          throw new CloudinaryError(
            "Cloudinary rejected the upload (Invalid Signature).",
          );
        },
      }),
    );
    assert.equal(r.status, 502);
    assert.match(String(r.body.error), /Invalid Signature/);
    assert.equal(calls.save, 0);
  });
  await t(
    "save failure after upload -> 500 and the uploaded file is discarded (no orphan)",
    async () => {
      reset();
      const r = await processImageUpload(
        form({ file: file(PNG, "a.png"), alt: "x" }),
        deps({
          save: async () => {
            throw new Error("db down");
          },
        }),
      );
      assert.equal(r.status, 500);
      assert.deepEqual(calls.discard, [UP.publicId]);
    },
  );

  console.log("Resume upload decisions");
  const rc = {
    inserted: null as null | { filename: string; size: number; sha256: string },
    current: [] as string[],
  };
  const rdeps = (over: Partial<ResumeDeps> = {}): ResumeDeps => ({
    dbReady: true,
    count: async () => 0,
    insert: async (d) => {
      rc.inserted = { filename: d.filename, size: d.size, sha256: d.sha256 };
      return { id: "507f1f77bcf86cd799439012" };
    },
    makeCurrent: async (id) => {
      rc.current.push(id);
    },
    ...over,
  });
  await t(
    "accepts a PDF, records its SHA-256, and makes it current by default",
    async () => {
      rc.current = [];
      const r = await processResumeUpload(
        form({ file: file(PDF, "Momen CV (2026).pdf", "application/pdf") }),
        rdeps(),
      );
      assert.equal(r.status, 201);
      assert.equal(r.body.current, true);
      assert.deepEqual(rc.current, ["507f1f77bcf86cd799439012"]);
      assert.equal(rc.inserted!.sha256, createHash("sha256").update(PDF).digest("hex"));
      assert.equal(rc.inserted!.filename, "Momen-CV-2026.pdf");
      assert.equal(rc.inserted!.size, PDF.byteLength);
    },
  );
  await t("makeCurrent=off keeps the existing current resume", async () => {
    rc.current = [];
    const r = await processResumeUpload(
      form({ file: file(PDF, "a.pdf"), makeCurrent: "off" }),
      rdeps(),
    );
    assert.equal(r.status, 201);
    assert.equal(r.body.current, false);
    assert.deepEqual(rc.current, []);
  });
  await t("rejects a PNG renamed .pdf, an SVG, and an oversized PDF", async () => {
    assert.equal(
      (
        await processResumeUpload(
          form({ file: file(PNG, "cv.pdf", "application/pdf") }),
          rdeps(),
        )
      ).status,
      400,
    );
    assert.equal(
      (await processResumeUpload(form({ file: file(SVG, "cv.pdf") }), rdeps())).status,
      400,
    );
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(PDF);
    assert.equal(
      (await processResumeUpload(form({ file: file(big, "cv.pdf") }), rdeps())).status,
      413,
    );
  });
  await t(`caps saved versions at ${MAX_RESUME_VERSIONS} (409)`, async () => {
    assert.equal(
      (
        await processResumeUpload(
          form({ file: file(PDF, "a.pdf") }),
          rdeps({ count: async () => MAX_RESUME_VERSIONS }),
        )
      ).status,
      409,
    );
  });
  await t("without a database -> 503, after the file has been validated", async () => {
    assert.equal(
      (
        await processResumeUpload(
          form({ file: file(PDF, "a.pdf") }),
          rdeps({ dbReady: false }),
        )
      ).status,
      503,
    );
    assert.equal(
      (
        await processResumeUpload(
          form({ file: file(PNG, "a.pdf") }),
          rdeps({ dbReady: false }),
        )
      ).status,
      400,
    );
  });

  console.log(`\n${passed} media checks passed`);
}
main().catch((e) => {
  console.error("\nFAILED:", e);
  process.exit(1);
});
