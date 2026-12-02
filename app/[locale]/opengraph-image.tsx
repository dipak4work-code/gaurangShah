import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

import { getShopSettings } from "@/lib/data/shop-settings";

// Site-wide share image (WhatsApp, Facebook, Google). Product pages with a
// photo use that photo instead (see lib/seo.ts).
//
// The shop's Gujarati name comes from the logo banner (a picture), because the
// image renderer (Satori) cannot shape Gujarati text itself.
export const alt = "Shop preview";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const [shop, inter, banner] = await Promise.all([
    getShopSettings(),
    readFile(join(process.cwd(), "assets/fonts/Inter-Bold.ttf")),
    readFile(join(process.cwd(), "public/brand/banner.png")),
  ]);
  const bannerSrc = `data:image/png;base64,${banner.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        background: "#FFFFFF",
        padding: "56px 48px 52px",
        fontFamily: "Inter",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori needs a plain img */}
      <img src={bannerSrc} width={1100} height={200} alt="" />
      <div style={{ fontSize: 44, color: "#1F6F43" }}>{shop.shopName.en}</div>
      <div style={{ fontSize: 30, color: "#5F5F5F" }}>
        Kirana &amp; General Store
      </div>
      <div style={{ display: "flex", gap: 16 }}>
        <div
          style={{
            background: "#E8A317",
            color: "#1E1E1E",
            fontSize: 30,
            padding: "10px 24px",
            borderRadius: 16,
          }}
        >
          Prices &amp; stock online
        </div>
        <div
          style={{
            background: "#25D366",
            color: "#0B3D20",
            fontSize: 30,
            padding: "10px 24px",
            borderRadius: 16,
          }}
        >
          Send your list on WhatsApp
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [{ name: "Inter", data: inter, weight: 700, style: "normal" }],
    },
  );
}
