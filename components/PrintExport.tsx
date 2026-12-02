"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import FoldMapChart from "./tracker/FoldMapChart";
import InfoTip from "./ui/InfoTip";
import { DEFAULT_PAINT_COLOR } from "@/lib/types";
import { SITE_URL } from "@/lib/site";
import { silhouetteRects } from "@/lib/silhouette";
import { makeCutout } from "@/lib/imageCutout";
import type { FoldingPattern } from "@/lib/types";
import { track } from "@/lib/analytics";

/** Mode 1 — Print-Ready Export: branded table, or a visual fold-map chart. */
export default function PrintExport() {
  const { pattern, setView, thumbnail } = useStore();
  const [layout, setLayout] = useState<"table" | "map">("table");
  if (!pattern) return null;

  const { config, pages } = pattern;
  // Single-line MMF always carries exactly one [top, bottom] pair per leaf,
  // so it keeps the fixed Top/Bottom columns. Multiline MMF (2-3 independent
  // fold bands per leaf) needs one "line" labeled pair of columns per band
  // instead, the same variable-column-count idea Cut & Fold already uses.
  const isSingleLineMMF = config.mode === "MMF" && (config.mmfLines ?? 1) <= 1;
  const maxMarks = pages.reduce((m, p) => Math.max(m, p.marksCm.length), 0);
  const headers = isSingleLineMMF
    ? ["עלה", "עמוד", "עליון (ס״מ)", "תחתון (ס״מ)"]
    : config.mode === "MMF"
    ? ["עלה", "עמוד", ...Array.from({ length: maxMarks }, (_, i) =>
        i % 2 === 0 ? `קו ${i / 2 + 1} - עליון` : `קו ${Math.floor(i / 2) + 1} - תחתון`
      )]
    : ["עלה", "עמוד", ...Array.from({ length: maxMarks }, (_, i) =>
        i % 2 === 0 ? `${config.mode === "PAINT" ? "צביעה" : "גזירה"} ${i / 2 + 1} מ-` : `עד`
      )];

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Screen-only controls */}
      <div className="no-print flex items-center justify-between mb-6">
        <button
          onClick={() => setView("tracker")}
          className="text-sm px-3 py-1.5 rounded-lg border"
          style={{ borderColor: "var(--line)" }}
        >
          → חזרה למעקב
        </button>
        <div className="flex items-center gap-3">
          <InfoTip
            align="end"
            text="טבלה: המידות בס״מ לכל עמוד. מפת קיפולים: אותו מידע כציור - שורה לכל דף, הפס השחור מראה איפה לקפל, והקו המודגש מימין הוא הקצה העליון של הדף. במפה התמונה זהה בספר בעברית ובאנגלית - רק מספרי העמודים משתנים."
          />
          <div className="flex rounded-lg border overflow-hidden" style={{ borderColor: "var(--line)" }}>
            <button
              onClick={() => setLayout("table")}
              className="px-3 py-1.5 text-sm font-semibold"
              style={
                layout === "table"
                  ? { background: "var(--ink)", color: "#fff" }
                  : { background: "var(--paper)" }
              }
            >
              טבלה
            </button>
            <button
              onClick={() => setLayout("map")}
              className="px-3 py-1.5 text-sm font-semibold"
              style={
                layout === "map"
                  ? { background: "var(--ink)", color: "#fff" }
                  : { background: "var(--paper)" }
              }
            >
              מפת קיפולים
            </button>
          </div>
          <button
            onClick={() => {
              track("print_pattern");
              window.print();
            }}
            className="px-4 py-2 rounded-lg font-semibold text-white"
            style={{ background: "var(--coral)" }}
          >
            הדפסה / שמירה כ-PDF
          </button>
        </div>
      </div>

      {/* Branded header — embedded in the printed document */}
      <div className="pb-4 mb-4 border-b" style={{ borderColor: "var(--ink)" }}>
        {/* Logo on the left, the design itself (same height) on the right. */}
        <div dir="ltr" className="flex items-center justify-between gap-4 mb-3">
          <a href={SITE_URL} target="_blank" rel="noopener" aria-label="מקפלא - לעמוד הראשי">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/mekapele-logo.png" alt="מקפלא - מחולל תבניות לפיסול ספרים" className="h-12 w-auto" />
          </a>
          <a href={SITE_URL} target="_blank" rel="noopener" aria-label="מקפלא - לעמוד הראשי" className="max-w-[40%]">
            <DesignImage pattern={pattern} image={thumbnail} />
          </a>
        </div>
        <div>
          <h1 className="font-display text-xl">תבנית קיפול ספר</h1>
          <p className="text-sm text-[var(--ink-soft)] tabular">
            עמודים {config.firstPage}–{config.lastPage} · {pages.length} עלים · גובה עמוד{" "}
            {config.pageHeightCm} ס״מ · מרווח אנכי {config.verticalSpacingCm} ס״מ ·{" "}
            {config.mode === "MMF"
              ? (config.mmfLines ?? 1) > 1
                ? `סימון וקיפול (${config.mmfLines} קווים)`
                : "סימון וקיפול"
              : config.mode === "PAINT"
              ? "צביעה"
              : "גזירה וקיפול"}{" "}
            {config.mode === "PAINT" && (
              <span
                className="inline-block w-3 h-3 rounded-sm align-middle border"
                style={{ background: config.paintColor || DEFAULT_PAINT_COLOR, borderColor: "var(--line)" }}
              />
            )}{" "}
            · {config.direction}
          </p>
        </div>
      </div>

      {layout === "table" ? (
        // Cut & Fold can put a couple dozen marks on one busy leaf, each its
        // own column. `w-full` used to force that many columns into the
        // container width, squeezing each one until autotable-style text
        // wrapped mid-number. `overflow-x-auto` + `nowrap` let the table
        // grow as wide as it needs instead - every column stays wide enough
        // for a whole number on one line, and it simply scrolls (or, when
        // printed, shrinks to fit the page) rather than wrapping.
        <div className="overflow-x-auto">
          <table className="print-table text-sm tabular border-collapse" style={{ whiteSpace: "nowrap" }}>
            <thead>
              <tr>
                {headers.map((h, i) => (
                  <th
                    key={i}
                    className="text-center px-3 py-2 border"
                    style={{ borderColor: "var(--line)", background: "var(--paper-2)" }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pages.map((p) => (
                <tr key={p.leaf}>
                  <td className="px-3 py-1.5 border font-semibold" style={{ borderColor: "var(--line)" }}>
                    {p.leaf}
                  </td>
                  <td className="px-3 py-1.5 border" style={{ borderColor: "var(--line)" }}>
                    {p.page}
                  </td>
                  {p.isBlank ? (
                    <td
                      className="px-3 py-1.5 border text-center text-[var(--ink-soft)]"
                      style={{ borderColor: "var(--line)" }}
                      colSpan={headers.length - 2}
                    >
                      — אין קיפול —
                    </td>
                  ) : (
                    Array.from({ length: headers.length - 2 }, (_, i) => (
                      <td key={i} className="px-3 py-1.5 border text-center" style={{ borderColor: "var(--line)" }}>
                        {p.marksCm[i] !== undefined ? p.marksCm[i].toFixed(1) : ""}
                      </td>
                    ))
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <FoldMapChart
          pages={pages}
          pageHeightCm={config.pageHeightCm}
          direction={config.direction}
          barColor={config.mode === "PAINT" ? config.paintColor || DEFAULT_PAINT_COLOR : undefined}
        />
      )}
    </div>
  );
}

/** The design redrawn from its fold marks - black on transparent, h-12 like the logo. */
function DesignSilhouette({ pattern }: { pattern: FoldingPattern }) {
  const rects = silhouetteRects(pattern, 60, 14);
  if (!rects.length) return null;
  const w = Math.max(...rects.map((r) => r.x + r.w));
  return (
    <svg
      viewBox={`0 0 ${w} 14`}
      className="h-12 w-auto"
      role="img"
      aria-label="תמונת הדגם"
      shapeRendering="crispEdges"
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill="#000" />
      ))}
    </svg>
  );
}

/** The uploaded image without its background (falls back to the silhouette). */
function DesignImage({ pattern, image }: { pattern: FoldingPattern; image: string | null }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    makeCutout(image, pattern.config.autoThreshold).then((c) => alive && setSrc(c?.dataUrl ?? null));
    return () => {
      alive = false;
    };
  }, [image, pattern.config.autoThreshold]);
  if (!src) return <DesignSilhouette pattern={pattern} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="תמונת הדגם" className="h-12 w-auto max-w-full object-contain" />;
}
