import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "StickerPrice — Used Car Advertised Price Estimator";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FAFBFC",
          color: "#1C2126",
          padding: "56px 64px",
          border: "12px solid #1C2126",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "3px solid #1C2126",
            paddingBottom: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                backgroundColor: "#00664F",
                color: "#FAFBFC",
                fontWeight: 900,
                fontSize: "28px",
                padding: "10px 16px",
              }}
            >
              SP
            </div>
            <div style={{ fontSize: "36px", fontWeight: 900, letterSpacing: "-0.03em" }}>
              STICKERPRICE
            </div>
          </div>
          <div
            style={{
              backgroundColor: "#F5C518",
              color: "#1C2126",
              fontSize: "19px",
              fontWeight: 700,
              padding: "8px 16px",
            }}
          >
            USA MARKET · CAR_YEAR 2026
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "70px",
              fontWeight: 900,
              lineHeight: 1.02,
              letterSpacing: "-0.04em",
              maxWidth: "980px",
            }}
          >
            ESTIMATED ADVERTISED PRICE, LINE BY LINE.
          </div>
          <div style={{ fontSize: "26px", color: "#4B5560", maxWidth: "860px", lineHeight: 1.4 }}>
            Compare vehicles, inspect mileage and model-year curves, and check
            real test-set error bands from Cars.com listings.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid #DDE1E4",
            paddingTop: "20px",
            fontSize: "18px",
            color: "#4B5560",
          }}
        >
          <span>Vivek Uraiti · Novosibirsk State University (M.S. AI &amp; Big Data Analytics)</span>
          <span style={{ color: "#00664F", fontWeight: 700 }}>CC BY 4.0 Dataset</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
