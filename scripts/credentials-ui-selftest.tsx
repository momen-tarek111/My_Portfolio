import { renderToStaticMarkup } from "react-dom/server";
import { CertificatesSection, EducationSection } from "../src/components/sections/education-certificates";
import { allFields } from "../src/lib/admin/fields";
import { certificateInput, educationInput } from "../src/lib/validation/content";
import { readFileSync } from "node:fs";

let n = 0;
function ok(c: unknown, m: string) {
  if (!c) throw new Error("FAIL: " + m);
  n++;
}
const img = { id: "a".repeat(24), url: "https://res.cloudinary.com/x/image/upload/v1/c.jpg", width: 1600, height: 1200, alt: "Certificate" };
const cert = { id: "1", title: "Angular", issuer: "ITI", skills: ["TypeScript"], visible: true, order: 1 };

const withImg = renderToStaticMarkup(<CertificatesSection items={[{ ...cert, imageAsset: img, verifyUrl: "https://example.com/v" }]} />);
ok(withImg.includes("res.cloudinary.com") && withImg.includes("Verify credential"), "certificate card shows image and verify link");
ok(withImg.includes('href="/certificates"'), "links to the certificates page");
ok(!renderToStaticMarkup(<CertificatesSection items={[cert]} />).includes("<img"), "no image -> no broken <img>");
ok(renderToStaticMarkup(<CertificatesSection items={[]} />) === "", "empty list renders nothing");

const edu = { id: "2", school: "Ain Shams University", degree: "BSc", startYear: 2022, endYear: 2026, visible: true, order: 1 };
ok(renderToStaticMarkup(<EducationSection items={[{ ...edu, logoAsset: img }]} />).includes("<img"), "education logo shown");
ok(!renderToStaticMarkup(<EducationSection items={[edu]} />).includes("<img"), "education without logo has no <img>");

ok(allFields("education").some((f) => f.name === "logo" && f.kind === "media"), "admin: education logo field");
for (const f of ["image", "credentialId", "skills", "description"])
  ok(allFields("certificate").some((x) => x.name === f), `admin: certificate ${f} field`);

ok(educationInput.safeParse({ ...edu, logo: "nope" }).success === false, "bad logo id rejected");
ok(certificateInput.safeParse({ title: "A", issuer: "B", image: "nope" }).success === false, "bad image id rejected");
ok(certificateInput.safeParse({ title: "A", issuer: "B", image: "a".repeat(24), skills: ["x"] }).success, "valid certificate accepted");

ok(readFileSync("src/app/sitemap.ts", "utf8").includes('"/certificates"'), "sitemap lists /certificates");
ok(/certificates/.test(readFileSync("src/components/layout/site-footer.tsx", "utf8")), "footer links to /certificates");
console.log(`credentials-ui selftest: ${n} checks passed`);
