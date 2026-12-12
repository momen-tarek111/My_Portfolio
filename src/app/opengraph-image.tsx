import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const alt = `${siteConfig.name}: ${siteConfig.title}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The default social card: only the name and title already shown on the site. Generated at build time. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "80px",
        background: "#0a0e14",
        backgroundImage:
          "radial-gradient(circle at 85% 20%, rgba(0,229,160,0.22), transparent 45%), radial-gradient(circle at 10% 90%, rgba(125,211,252,0.14), transparent 40%)",
        color: "#e6e6e6",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", fontSize: 28, color: "#00e5a0", letterSpacing: 2 }}>
        {"> whoami"}
      </div>
      <div style={{ display: "flex", fontSize: 92, fontWeight: 700, marginTop: 24 }}>
        {siteConfig.name}
      </div>
      <div style={{ display: "flex", fontSize: 40, marginTop: 16, color: "#9aa4b5" }}>
        {siteConfig.title}
      </div>
    </div>,
    size,
  );
}
