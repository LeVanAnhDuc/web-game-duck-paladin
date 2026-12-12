import type { UnitClass } from "../core/types";
import { TOKENS } from "./tokens";

const { css, stroke } = TOKENS;
const SW = `stroke="${css.ink}" stroke-width="${stroke.main}" stroke-linecap="round" stroke-linejoin="round"`;

function weapon(unitClass: UnitClass | "hero"): string {
  switch (unitClass) {
    case "spear":
      return `<line x1="196" y1="40" x2="196" y2="236" ${SW}/><path d="M196 24 L206 48 L186 48 Z" fill="${css.thep}" ${SW}/>`;
    case "infantry":
      return `<line x1="192" y1="120" x2="192" y2="224" ${SW}/><path d="M192 104 L200 124 L184 124 Z" fill="${css.thep}" ${SW}/>`;
    case "archer":
      return `<path d="M188 64 Q244 128 188 192" fill="none" ${SW}/><line x1="188" y1="64" x2="188" y2="192" stroke="${css.ink}" stroke-width="${stroke.small}"/>`;
    case "shield":
      return `<circle cx="196" cy="150" r="34" fill="${css.nghe}" ${SW}/><circle cx="196" cy="150" r="10" fill="${css.ngheLo}" ${SW}/>`;
    case "support":
      return `<circle cx="196" cy="170" r="26" fill="${css.nghe}" ${SW}/><line x1="184" y1="170" x2="208" y2="170" stroke="${css.ink}" stroke-width="${stroke.small}"/>`;
    case "cavalry":
      return `<line x1="206" y1="80" x2="206" y2="200" ${SW}/><path d="M206 64 L214 84 L198 84 Z" fill="${css.thep}" ${SW}/>`;
    case "hero":
      return `<line x1="204" y1="56" x2="204" y2="232" ${SW}/><path d="M204 36 L216 62 L192 62 Z" fill="${css.thep}" ${SW}/>`;
  }
}

function body(unitClass: UnitClass | "hero", fill: string, fillLo: string): string {
  if (unitClass === "cavalry") {
    // four-legged body with a rider
    return (
      `<rect x="52" y="140" width="130" height="58" rx="26" fill="${fill}" ${SW}/>` +
      [70, 90, 150, 170]
        .map((x) => `<line x1="${x}" y1="196" x2="${x}" y2="238" ${SW}/>`)
        .join("") +
      `<rect x="96" y="96" width="42" height="56" rx="16" fill="${fillLo}" ${SW}/>` +
      `<circle cx="117" cy="76" r="24" fill="${css.da}" ${SW}/>`
    );
  }
  if (unitClass === "hero") {
    return (
      `<path d="M72 96 L40 236 L168 236 L136 96 Z" fill="${fillLo}" ${SW}/>` +
      `<rect x="76" y="100" width="56" height="86" rx="22" fill="${fill}" ${SW}/>` +
      `<line x1="90" y1="186" x2="90" y2="238" ${SW}/><line x1="118" y1="186" x2="118" y2="238" ${SW}/>` +
      `<circle cx="104" cy="66" r="36" fill="${css.da}" ${SW}/>`
    );
  }
  return (
    `<rect x="78" y="108" width="52" height="82" rx="22" fill="${fill}" ${SW}/>` +
    `<line x1="92" y1="190" x2="92" y2="236" ${SW}/><line x1="116" y1="190" x2="116" y2="236" ${SW}/>` +
    `<circle cx="104" cy="76" r="30" fill="${css.da}" ${SW}/>`
  );
}

/**
 * Simple chibi silhouette drawn in code (ADR-0002): head, body and a weapon by class, 3px ink
 * stroke, side colour. Players face right, enemies left. 256x256.
 */
export function placeholderSvg(
  id: string,
  side: "player" | "enemy",
  unitClass: UnitClass | "hero",
): string {
  const fill = side === "player" ? css.cham : css.dich;
  const fillLo = side === "player" ? css.chamLo : css.dichLo;
  const art =
    `<ellipse cx="124" cy="242" rx="70" ry="8" fill="${css.ink}" fill-opacity="0.18"/>` +
    body(unitClass, fill, fillLo) +
    weapon(unitClass);
  // Enemies are mirrored so the placeholder faces left, matching artFacing() for no-file ids.
  const drawn = side === "enemy" ? `<g transform="translate(256,0) scale(-1,1)">${art}</g>` : art;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" data-id="${id}">${drawn}</svg>`;
}
