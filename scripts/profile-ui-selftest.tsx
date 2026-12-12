import { renderToStaticMarkup } from "react-dom/server";
import { ProfilePhoto } from "../src/components/ui/profile-photo";
import { SocialLinks } from "../src/components/ui/social-links";

let n = 0;
function ok(c: unknown, m: string) {
  if (!c) throw new Error("FAIL: " + m);
  n++;
}
const photo = renderToStaticMarkup(
  <ProfilePhoto
    asset={{ id: "1", url: "https://res.cloudinary.com/x/image/upload/v1/me.jpg", width: 2000, height: 3000, alt: "" }}
    fallbackAlt="Momen Tarek"
  />,
);
ok(photo.includes("c_fill,g_face,ar_4:5"), "face-aware 4:5 crop");
ok(photo.includes('alt="Momen Tarek"'), "fallback alt text");
ok(photo.includes('width="640"') && photo.includes('height="800"'), "intrinsic size (no layout shift)");
ok(/srcSet="[^"]*400w[^"]*800w/.test(photo), "srcset");

const html = renderToStaticMarkup(
  <SocialLinks githubUrl="https://github.com/momen-tarek111" linkedinUrl="https://www.linkedin.com/in/momen-tarek" whatsappUrl="https://wa.me/200000000000" email="a@b.dev" />,
);
ok(html.includes("@momen-tarek111") && html.includes("@momen-tarek"), "handles from URLs");
ok(html.includes('href="mailto:a@b.dev"'), "email link");
ok((html.match(/noopener noreferrer/g) ?? []).length === 3, "external links are noopener");
ok((html.match(/<svg/g) ?? []).length === 8, "icons rendered (4 + 4 arrows)");
ok(renderToStaticMarkup(<SocialLinks />) === "", "nothing rendered when no links are set");
ok(!html.includes("undefined"), "no undefined text");
console.log(`profile-ui selftest: ${n} checks passed`);
