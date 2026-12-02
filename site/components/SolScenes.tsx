"use client";

// Small motion scenes for the three solution cards (SVG + SMIL, no images). Reduced motion
// gets the same drawings standing still.

import { useEffect, useState } from "react";
import { reducedMotion } from "@/lib/motion";

const NAVY = "#102A43", TEAL = "#16B8A6", SKY = "#4C85E8", AMBER = "#F3AC4D";

function BikeGlyph({ color = TEAL, id }: { color?: string; id?: string }) {
  return (
    <g id={id} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <circle cx="-9" cy="4" r="6" stroke={NAVY} strokeWidth="2.2" />
      <circle cx="9" cy="4" r="6" stroke={NAVY} strokeWidth="2.2" />
      <path d="M-9 4 -3 -6h9l3 10M-3 -6 2 4h-11M5 -9h4" stroke={color} strokeWidth="2.6" />
    </g>
  );
}
function Dock({ x, y, n, label, tone = TEAL }: { x: number; y: number; n: number; label?: string; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-42" y="10" width="84" height="10" rx="5" fill="#E3EAF0" />
      <rect x="-42" y="18" width="84" height="3" rx="1.5" fill={tone} />
      <rect x="-48" y="-30" width="5" height="50" rx="2.5" fill={NAVY} />
      <rect x="-56" y="-42" width="21" height="16" rx="5" fill={tone} />
      <path d="M-49.5 -37.5v6M-46 -36h-4.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      {Array.from({ length: n }, (_, i) => <g key={i} transform={`translate(${-22 + i * 22} 0)`}><BikeGlyph /></g>)}
      {label && <text x="0" y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill="#5A7088">{label}</text>}
    </g>
  );
}

export function SceneBikes({ labels }: { labels: [string, string] }) {
  const anim = useAnim();
  return (
    <svg viewBox="0 0 320 170" className="scene" role="img" aria-label={labels.join(" → ")}>
      <rect x="0" y="0" width="320" height="170" rx="22" fill="#F1F8F7" />
      <path d="M0 132 Q160 118 320 132 V170 H0z" fill="#E6EFF2" />
      {/* station on its pier */}
      <g transform="translate(62 70)">
        <rect x="-6" y="10" width="12" height="52" rx="3" fill="#C9D4DF" />
        <rect x="-46" y="-2" width="92" height="12" rx="6" fill="#DCE5EC" />
        <rect x="-38" y="-26" width="76" height="24" rx="12" fill="#fff" stroke={NAVY} strokeWidth="2" />
        <rect x="-30" y="-20" width="60" height="8" rx="4" fill={SKY} opacity=".35" />
        <rect x="-38" y="-8" width="76" height="4" fill={TEAL} />
        <text x="0" y="82" textAnchor="middle" fontSize="11" fontWeight="700" fill="#5A7088">{labels[0]}</text>
      </g>
      <path id="sb-path" d="M92 128 C150 100 190 150 246 120" stroke={AMBER} strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" fill="none">
        {anim && <animate attributeName="stroke-dashoffset" from="0" to="-18" dur="0.8s" repeatCount="indefinite" />}
      </path>
      <Dock x={258} y={106} n={2} label={labels[1]} />
      <g>
        <BikeGlyph color={AMBER} />
        {anim ? <animateMotion dur="3.4s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;0.75;1" calcMode="linear" path="M92 120 C150 92 190 142 236 110" />
          : <animateMotion dur="1s" fill="freeze" keyPoints="0.6;0.6" keyTimes="0;1" path="M92 120 C150 92 190 142 236 110" />}
      </g>
    </svg>
  );
}

export function SceneOwners({ labels }: { labels: [string, string, string] }) {
  const anim = useAnim();
  return (
    <svg viewBox="0 0 320 170" className="scene" role="img" aria-label={labels.join(", ")}>
      <rect x="0" y="0" width="320" height="170" rx="22" fill="#FFF6E9" />
      {/* owner */}
      <g transform="translate(58 92)">
        <circle cx="0" cy="-30" r="13" fill="#C98A5E" />
        <path d="M-13 -33c0-9 6-14 13-14s13 5 13 13c-5 0-10-2-13-6-3 4-8 7-13 7z" fill={NAVY} />
        <path d="M-24 22c2-18 11-28 24-28s22 10 24 28z" fill={TEAL} />
        <text x="0" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="#5A7088">{labels[0]}</text>
      </g>
      {/* bike handed in, inspection tick */}
      <g transform="translate(160 104)">
        <BikeGlyph color={AMBER} />
        <g transform="translate(16 -26)">
          <circle r="11" fill="#fff" stroke={TEAL} strokeWidth="2" />
          <path d="M-5 0l3.5 3.5L5.5-4" stroke={TEAL} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {anim && <animate attributeName="stroke-dasharray" values="0 20;20 0;20 0" keyTimes="0;0.3;1" dur="3s" repeatCount="indefinite" />}
          </path>
        </g>
        <text x="0" y="36" textAnchor="middle" fontSize="11" fontWeight="700" fill="#5A7088">{labels[1]}</text>
      </g>
      {/* wallet */}
      <g transform="translate(262 92)">
        <rect x="-30" y="-20" width="60" height="40" rx="10" fill={NAVY} />
        <rect x="6" y="-8" width="24" height="16" rx="6" fill={TEAL} />
        <circle cx="16" cy="0" r="3" fill="#fff" />
        <text x="0" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="#5A7088">{labels[2]}</text>
      </g>
      {[0, 1, 2].map((i) => (
        <g key={i} opacity={anim ? 0 : i === 1 ? 1 : 0}>
          <circle r="8" fill={AMBER} stroke="#C9851F" strokeWidth="1.5" />
          <text y="3.5" textAnchor="middle" fontSize="6.5" fontWeight="800" fill={NAVY}>E£</text>
          {anim ? <>
            <animateMotion dur="2.4s" begin={`${i * 0.8}s`} repeatCount="indefinite" path="M178 86 Q215 40 250 80" />
            <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.8;1" dur="2.4s" begin={`${i * 0.8}s`} repeatCount="indefinite" />
          </> : <animateMotion dur="1s" fill="freeze" keyPoints="0.5;0.5" keyTimes="0;1" path="M178 86 Q215 40 250 80" />}
        </g>
      ))}
    </svg>
  );
}

export function SceneHop({ labels }: { labels: [string, string] }) {
  const anim = useAnim();
  const D = "4s";
  return (
    <svg viewBox="0 0 320 170" className="scene" role="img" aria-label={labels.join(" → ")}>
      <rect x="0" y="0" width="320" height="170" rx="22" fill="#EEF3FC" />
      <Dock x={74} y={100} n={2} label={labels[0]} tone={SKY} />
      <Dock x={246} y={100} n={0} label={labels[1]} />
      {/* the bike that ends in the empty dock */}
      <g transform="translate(246 100)"><g opacity={anim ? 0 : 1}><BikeGlyph />
        {anim && <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.68;0.7;0.97;1" dur={D} repeatCount="indefinite" />}</g></g>
      {/* the third bike at the full dock, before it leaves */}
      <g transform="translate(118 100)"><g><BikeGlyph />
        {anim && <animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.12;0.14;0.97;1" dur={D} repeatCount="indefinite" />}</g></g>
      <path d="M118 92 Q182 18 246 92" stroke={SKY} strokeWidth="2" strokeDasharray="3 6" fill="none" strokeLinecap="round" />
      {anim && (
        <g opacity="0">
          <BikeGlyph color={AMBER} />
          <animateMotion dur={D} repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.13;0.69;1" path="M118 100 Q182 26 246 100" />
          <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.12;0.14;0.68;0.7;1" dur={D} repeatCount="indefinite" />
        </g>
      )}
      <g transform="translate(246 40)" opacity={anim ? 0 : 1}>
        <rect x="-38" y="-13" width="76" height="26" rx="13" fill={NAVY} />
        <path d="M-26 -5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill={AMBER} />
        <text x="6" y="4.5" textAnchor="middle" fontSize="12" fontWeight="800" fill={AMBER}>+150</text>
        {anim && <>
          <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.7;0.76;0.95;1" dur={D} repeatCount="indefinite" />
          <animateTransform attributeName="transform" type="translate" values="246 46;246 46;246 36;246 36" keyTimes="0;0.7;0.8;1" dur={D} repeatCount="indefinite" />
        </>}
      </g>
    </svg>
  );
}

function useAnim() {
  const [a, setA] = useState(false);
  useEffect(() => { setA(!reducedMotion()); }, []); // eslint-disable-line react-hooks/set-state-in-effect
  return a;
}
