import { ImageResponse } from "next/og";
import { DB } from "@/data/consoles";

export const alt = "Cabral Games Collection";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Cartão mostrado quando o link do site é compartilhado. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 90,
          background: "#14211a",
          color: "#f4f4f2",
        }}
      >
        <div style={{ fontSize: 84, letterSpacing: 6 }}>CABRAL GAMES</div>
        <div style={{ fontSize: 84, letterSpacing: 6 }}>COLLECTION</div>
        <div style={{ width: 120, height: 6, background: "#46a86f", margin: "36px 0" }} />
        <div style={{ fontSize: 36, color: "#b9c4bd" }}>
          {`${DB.length} consoles, de 1972 a 2025`}
        </div>
      </div>
    ),
    size
  );
}
