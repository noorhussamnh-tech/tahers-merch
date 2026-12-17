/**
 * A red rubber stamp: SOLD OUT, worn ink, slightly crooked. Shown over
 * "The night" only once every seat is paid for (not while seats are merely
 * held by buyers mid-payment, which may still come back on sale).
 */
import { useId } from "react";

import { cn } from "@/lib/utils";

export function SoldOutStamp({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const ring = `ring-${id}`;
  const ringBottom = `ringb-${id}`;
  const worn = `worn-${id}`;
  const ink = "#9e1620";

  return (
    <svg
      viewBox="0 0 320 320"
      role="img"
      aria-label="Sold out: التذاكر خلصت"
      className={cn("pointer-events-none select-none mix-blend-multiply", className)}
      style={{ transform: "rotate(-14deg)" }}
    >
      <defs>
        {/* Rough edges and gaps in the ink, like a real rubber stamp. */}
        <filter id={worn} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            seed="7"
            result="grain"
          />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="3" result="rough" />
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.045"
            numOctaves="3"
            seed="3"
            result="blotch"
          />
          <feColorMatrix
            in="blotch"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.55"
            result="holes"
          />
          <feComposite in="rough" in2="holes" operator="in" />
        </filter>
        <path id={ring} d="M 160 160 m -122 0 a 122 122 0 1 1 244 0" />
        <path id={ringBottom} d="M 160 160 m -134 0 a 134 134 0 0 0 268 0" />
      </defs>

      <g filter={`url(#${worn})`} fill={ink} stroke={ink}>
        <circle cx="160" cy="160" r="150" fill="none" strokeWidth="9" />
        <circle cx="160" cy="160" r="104" fill="none" strokeWidth="3" />

        <text
          fontFamily="Poppins, sans-serif"
          fontWeight="700"
          fontSize="22"
          letterSpacing="5"
          stroke="none"
        >
          <textPath href={`#${ring}`} startOffset="50%" textAnchor="middle">
            TAHER EL MOATAZ BELLAH
          </textPath>
        </text>
        <text
          fontFamily="Poppins, sans-serif"
          fontWeight="700"
          fontSize="22"
          letterSpacing="6"
          stroke="none"
        >
          <textPath href={`#${ringBottom}`} startOffset="50%" textAnchor="middle">
            26 · 12 · 2026
          </textPath>
        </text>

        {/* Stars above and below the band. */}
        <text x="160" y="112" textAnchor="middle" fontSize="20" stroke="none" letterSpacing="10">
          ★ ★ ★
        </text>

        {/* The band. */}
        <g transform="rotate(-6 160 160)">
          <rect x="6" y="122" width="308" height="76" fill="#f2eae4" strokeWidth="8" />
          <text
            x="160"
            y="178"
            textAnchor="middle"
            fontFamily="Poppins, sans-serif"
            fontWeight="800"
            fontSize="54"
            letterSpacing="2"
            stroke="none"
          >
            SOLD OUT
          </text>
        </g>

        <text
          x="160"
          y="242"
          textAnchor="middle"
          direction="rtl"
          fontFamily='"IBM Plex Sans Arabic", sans-serif'
          fontWeight="700"
          fontSize="22"
          stroke="none"
        >
          التذاكر خلصت
        </text>
      </g>
    </svg>
  );
}
