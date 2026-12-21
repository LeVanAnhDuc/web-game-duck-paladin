import { TOKENS } from "./tokens";

const { css, stroke } = TOKENS;
const S = `stroke="${css.ink}" stroke-width="${stroke.main}" stroke-linecap="round" stroke-linejoin="round"`;
const S2 = `stroke="${css.ink}" stroke-width="${stroke.small}" stroke-linecap="round" stroke-linejoin="round"`;

const PICTOGRAMS: Record<string, string> = {
  // bamboo stalk sweeping in an arc
  nho_tre:
    `<path d="M26 92 Q34 38 96 34" fill="none" stroke="${css.ink}" stroke-width="15" stroke-linecap="round"/>` +
    `<path d="M26 92 Q34 38 96 34" fill="none" stroke="${css.luc}" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="M29 74 Q34 66 42 64 M44 50 Q52 46 58 48 M66 40 Q74 36 80 38" fill="none" ${S2}/>` +
    `<path d="M96 34 Q108 26 112 38 Q104 44 96 34 Z" fill="${css.lucHi}" ${S2}/>` +
    `<path d="M92 50 Q104 52 108 62" fill="none" stroke="${css.nghe}" stroke-width="3" stroke-linecap="round"/>`,
  // rising rock wall
  doi_non:
    `<path d="M22 98 L22 74 L38 74 L38 56 L58 56 L58 40 L84 40 L84 62 L104 62 L104 98 Z" fill="${css.thep}" ${S}/>` +
    `<path d="M58 40 L84 40 L84 62 L58 62 Z" fill="${css.ngheHi}" ${S2}/>` +
    `<path d="M22 98 L104 98 L104 86 L22 86 Z" fill="${css.ngheLo}" ${S2}/>` +
    `<path d="M38 74 L38 98 M58 56 L58 98 M84 62 L84 98" fill="none" ${S2}/>` +
    `<path d="M14 98 L112 98" fill="none" ${S}/>`,
  // green healing herb leaf
  hoi_mau:
    `<path d="M64 100 Q64 60 64 28" fill="none" ${S}/>` +
    `<path d="M64 98 Q18 92 20 50 Q62 48 64 98 Z" fill="${css.luc}" ${S}/>` +
    `<path d="M64 98 Q110 92 108 50 Q66 48 64 98 Z" fill="${css.lucHi}" ${S}/>` +
    `<path d="M64 50 Q40 22 66 20 Q88 22 64 50 Z" fill="${css.lucLo}" ${S2}/>` +
    `<path d="M64 98 L34 66 M64 98 L94 66" fill="none" ${S2}/>` +
    `<path d="M92 24 l0 14 M85 31 l14 0" stroke="${css.son}" stroke-width="5" stroke-linecap="round"/>`,
  // rain of arrows
  mua_ten:
    [30, 62, 94]
      .map(
        (x, i) =>
          `<path d="M${x + 12} ${24 + i * 6} L${x - 8} ${86 + i * 4}" fill="none" ${S}/>` +
          `<path d="M${x - 8} ${86 + i * 4} l-3 -13 l13 6 Z" fill="${css.thep}" ${S2}/>` +
          `<path d="M${x + 12} ${24 + i * 6} l9 2 M${x + 11} ${31 + i * 6} l9 2" fill="none" stroke="${css.son}" stroke-width="4" stroke-linecap="round"/>`,
      )
      .join("") +
    `<path d="M22 104 Q64 92 106 104" fill="none" stroke="${css.cham}" stroke-width="4" stroke-linecap="round"/>`,
  // round woven shield, glowing
  khien:
    `<circle cx="64" cy="64" r="44" fill="${css.ngheHi}" opacity="0.55"/>` +
    `<circle cx="64" cy="64" r="34" fill="${css.nghe}" ${S}/>` +
    `<circle cx="64" cy="64" r="22" fill="${css.ngheLo}" ${S2}/>` +
    `<circle cx="64" cy="64" r="8" fill="${css.son}" ${S2}/>` +
    `<path d="M64 30 L64 98 M30 64 L98 64 M40 40 L88 88 M88 40 L40 88" fill="none" ${S2}/>`,
  // rice ball wrapped in leaf
  com_nam:
    `<path d="M24 82 Q22 36 64 32 Q106 36 104 82 Q64 98 24 82 Z" fill="${css.da}" ${S}/>` +
    `<path d="M24 82 Q64 98 104 82 Q96 104 64 104 Q32 104 24 82 Z" fill="${css.luc}" ${S}/>` +
    `<path d="M32 90 Q64 104 96 90" fill="none" stroke="${css.lucHi}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M44 56 l6 0 M64 48 l6 0 M80 60 l6 0 M54 70 l6 0" stroke="${css.daLo}" stroke-width="4" stroke-linecap="round"/>`,
  // lightning bolt
  sam_set:
    `<path d="M72 14 L34 70 L58 70 L48 114 L96 52 L70 52 Z" fill="${css.nghe}" ${S}/>` +
    `<path d="M72 14 L58 70 L70 52 Z" fill="${css.ngheHi}" ${S2}/>` +
    `<path d="M20 36 l10 6 M108 82 l-10 -6" stroke="${css.cham}" stroke-width="4" stroke-linecap="round"/>`,
  // war drum with motion lines
  trong_tran:
    `<path d="M32 46 L32 90 Q64 104 96 90 L96 46 Z" fill="${css.son}" ${S}/>` +
    `<path d="M32 46 L32 56 Q64 70 96 56 L96 46 Q64 60 32 46 Z" fill="${css.sonLo}" ${S2}/>` +
    `<ellipse cx="64" cy="46" rx="32" ry="12" fill="${css.da}" ${S}/>` +
    `<path d="M42 62 L48 94 M64 66 L64 100 M86 62 L80 94" fill="none" stroke="${css.nghe}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M18 18 L36 30 M110 18 L92 30 M64 8 L64 26" stroke="${css.ink}" stroke-width="4" stroke-linecap="round"/>`,
  // iron armor
  giap_sat:
    `<path d="M34 28 L48 22 Q64 36 80 22 L94 28 L108 46 L92 58 L92 104 L36 104 L36 58 L20 46 Z" fill="${css.cham}" ${S}/>` +
    `<path d="M64 36 L64 104 M36 70 L92 70 M36 86 L92 86" fill="none" ${S2}/>` +
    `<path d="M20 46 L36 58 L36 70 L26 58 Z" fill="${css.chamHi}" ${S2}/>` +
    `<circle cx="64" cy="54" r="6" fill="${css.thep}" ${S2}/>`,
  // bronze sword
  kiem_dong:
    `<path d="M64 12 L74 22 L74 80 L54 80 L54 22 Z" fill="${css.thep}" ${S}/>` +
    `<path d="M64 12 L74 22 L74 80 L64 80 Z" fill="${css.ngheLo}" ${S2}/>` +
    `<rect x="36" y="80" width="56" height="10" rx="4" fill="${css.go}" ${S}/>` +
    `<rect x="58" y="90" width="12" height="22" fill="${css.son}" ${S}/>` +
    `<circle cx="64" cy="116" r="5" fill="${css.nghe}" ${S2}/>`,
  // pearl
  ngoc_trai:
    `<path d="M20 90 Q64 70 108 90 Q96 112 64 112 Q32 112 20 90 Z" fill="${css.cham}" ${S}/>` +
    `<path d="M20 90 Q64 70 108 90" fill="none" stroke="${css.chamHi}" stroke-width="4" stroke-linecap="round"/>` +
    `<circle cx="64" cy="60" r="30" fill="${css.da}" ${S}/>` +
    `<path d="M64 60 m-30 0 a30 30 0 0 0 60 0 Q64 74 34 60 Z" fill="${css.daLo}" opacity="0.8"/>` +
    `<path d="M48 48 Q54 38 64 36" fill="none" stroke="${css.paper}" stroke-width="6" stroke-linecap="round"/>`,
  // rice sack
  bao_gao:
    `<path d="M44 26 L84 26 L92 40 Q106 62 100 98 Q64 112 28 98 Q22 62 36 40 Z" fill="${css.paperDot}" ${S}/>` +
    `<path d="M92 40 Q106 62 100 98 Q86 104 76 105 Q90 66 76 40 Z" fill="${css.daLo}" ${S2}/>` +
    `<path d="M36 40 L92 40" fill="none" ${S}/>` +
    `<path d="M56 36 L72 36 L78 26 L50 26 Z" fill="${css.son}" ${S2}/>` +
    `<path d="M48 62 l8 8 M70 66 l8 8 M52 84 l8 4" stroke="${css.nghe}" stroke-width="4" stroke-linecap="round"/>`,
  // red talisman paper
  bua_ho_menh:
    `<path d="M40 16 L88 16 L88 106 L64 98 L40 106 Z" fill="${css.son}" ${S}/>` +
    `<path d="M88 16 L88 106 L64 98 L76 98 L76 16 Z" fill="${css.sonLo}" opacity="0.7"/>` +
    `<circle cx="64" cy="42" r="12" fill="${css.nghe}" ${S2}/>` +
    `<path d="M64 62 L64 86 M54 70 L74 70 M56 80 L72 80" fill="none" stroke="${css.nghe}" stroke-width="4" stroke-linecap="round"/>`,
  // longbow
  cung_dai:
    `<path d="M40 16 Q104 64 40 112" fill="none" stroke="${css.ink}" stroke-width="12" stroke-linecap="round"/>` +
    `<path d="M40 16 Q104 64 40 112" fill="none" stroke="${css.go}" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="M40 16 L40 112" fill="none" ${S2}/>` +
    `<path d="M40 64 L112 64" fill="none" ${S}/>` +
    `<path d="M112 64 l-12 -8 l0 16 Z" fill="${css.thep}" ${S2}/>` +
    `<path d="M48 64 l-8 -8 M48 64 l-8 8" fill="none" stroke="${css.son}" stroke-width="3" stroke-linecap="round"/>`,
  // chapter 2 — a red war banner on a pole, streaming
  hich_me_linh:
    `<path d="M30 112 L30 18" fill="none" stroke="${css.ink}" stroke-width="10" stroke-linecap="round"/>` +
    `<path d="M30 112 L30 18" fill="none" stroke="${css.go}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M32 22 Q62 12 82 26 Q96 34 110 26 Q100 50 108 66 Q90 74 72 62 Q52 52 32 62 Z" fill="${css.son}" ${S}/>` +
    `<path d="M36 34 Q58 28 76 38 M36 48 Q56 42 74 52" fill="none" stroke="${css.nghe}" stroke-width="4" stroke-linecap="round"/>` +
    `<circle cx="30" cy="16" r="6" fill="${css.nghe}" ${S2}/>`,
  // an elephant head charging, trunk raised, speed lines behind
  voi_xung_tran:
    `<path d="M14 54 L34 54 M10 70 L32 70 M16 86 L34 86" stroke="${css.ink}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M40 40 Q48 22 72 22 Q100 22 104 48 Q108 62 100 72 Q112 84 112 100 Q104 104 98 96 Q94 86 86 84 Q80 100 64 100 Q44 100 40 80 Z" fill="${css.paperDot}" ${S}/>` +
    `<path d="M44 44 Q30 52 34 74 Q44 82 54 70 Q58 54 44 44 Z" fill="${css.daLo}" ${S2}/>` +
    `<path d="M74 84 Q70 98 82 106" fill="none" stroke="${css.paper}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M74 84 Q70 98 82 106" fill="none" ${S2}/>` +
    `<path d="M48 26 Q72 14 96 30 L90 38 Q72 28 52 36 Z" fill="${css.son}" ${S2}/>` +
    `<circle cx="84" cy="52" r="5" fill="${css.ink}"/>`,
  // flames licking up from a burning plank
  hoa_cong:
    `<path d="M64 108 Q26 104 30 70 Q34 50 48 40 Q46 58 58 62 Q52 36 70 16 Q72 40 88 50 Q100 60 98 78 Q96 104 64 108 Z" fill="${css.son}" ${S}/>` +
    `<path d="M64 104 Q44 100 46 80 Q50 66 58 62 Q60 76 70 78 Q66 62 76 52 Q86 66 84 82 Q82 102 64 104 Z" fill="${css.nghe}" ${S2}/>` +
    `<path d="M64 100 Q56 96 58 86 Q62 80 66 84 Q70 78 72 88 Q72 98 64 100 Z" fill="${css.ngheHi}"/>` +
    `<path d="M20 110 L108 110" fill="none" stroke="${css.go}" stroke-width="8" stroke-linecap="round"/>`,
  // a war horn raised, sound rings in front
  khi_the:
    `<path d="M22 92 Q40 40 86 38 L92 62 Q52 64 34 100 Z" fill="${css.paperDot}" ${S}/>` +
    `<path d="M86 38 Q100 50 92 62" fill="${css.ngheLo}" ${S}/>` +
    `<path d="M36 74 L58 64 M46 88 L64 72" fill="none" stroke="${css.son}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M100 30 Q114 50 100 70 M108 20 Q128 50 108 80" fill="none" stroke="${css.cham}" stroke-width="5" stroke-linecap="round"/>`,
  // a tall ironwood shield, plank lines and an iron boss
  khien_lim:
    `<path d="M34 22 L94 22 Q104 64 94 100 Q64 116 34 100 Q24 64 34 22 Z" fill="${css.go}" ${S}/>` +
    `<path d="M54 24 Q50 64 54 106 M74 24 Q78 64 74 106" fill="none" stroke="${css.goLo}" stroke-width="3"/>` +
    `<path d="M30 46 L98 46 M30 82 L98 82" fill="none" stroke="${css.thep}" stroke-width="6"/>` +
    `<circle cx="64" cy="64" r="12" fill="${css.thep}" ${S2}/>`,
  // a jade bangle with a knotted red cord
  vong_ngoc:
    `<circle cx="64" cy="60" r="36" fill="none" stroke="${css.ink}" stroke-width="22"/>` +
    `<circle cx="64" cy="60" r="36" fill="none" stroke="${css.luc}" stroke-width="15"/>` +
    `<path d="M40 40 Q50 30 62 28" fill="none" stroke="${css.lucHi}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M64 96 L56 116 M64 96 L72 116" fill="none" stroke="${css.son}" stroke-width="5" stroke-linecap="round"/>` +
    `<circle cx="64" cy="96" r="6" fill="${css.son}" ${S2}/>`,
  // chapter 3 — a timber rampart with a red Van Xuan pennant, a healing cross on the gate
  van_xuan:
    `<path d="M20 104 L20 50 L30 40 L40 50 L40 104 Z M44 104 L44 46 L54 36 L64 46 L64 104 Z M68 104 L68 46 L78 36 L88 46 L88 104 Z M92 104 L92 50 L102 40 L112 50 L112 104 Z" fill="${css.go}" ${S}/>` +
    `<path d="M16 66 L116 66 M16 88 L116 88" fill="none" stroke="${css.goLo}" stroke-width="5"/>` +
    `<path d="M78 36 L78 12" fill="none" ${S2}/>` +
    `<path d="M78 12 L100 18 L78 26 Z" fill="${css.son}" ${S2}/>` +
    `<path d="M54 74 l0 16 M46 82 l16 0" stroke="${css.lucHi}" stroke-width="6" stroke-linecap="round"/>`,
  // three spear heads rising side by side: the levies called up
  nghia_quan_hoan_chau:
    `<path d="M34 112 L34 40 M64 112 L64 28 M94 112 L94 40" fill="none" stroke="${css.ink}" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="M34 112 L34 40 M64 112 L64 28 M94 112 L94 40" fill="none" stroke="${css.go}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M34 18 L42 40 L26 40 Z M64 6 L72 28 L56 28 Z M94 18 L102 40 L86 40 Z" fill="${css.thep}" ${S2}/>` +
    `<path d="M26 48 L42 48 M56 36 L72 36 M86 48 L102 48" fill="none" stroke="${css.son}" stroke-width="5" stroke-linecap="round"/>`,
  // a boulder rolling down a slope, dust behind
  da_lan:
    `<path d="M10 108 L118 108 L118 96 Z" fill="${css.ngheLo}" ${S2}/>` +
    `<circle cx="70" cy="62" r="32" fill="${css.paperDot}" ${S}/>` +
    `<path d="M52 46 Q62 56 56 70 M78 40 Q72 58 88 70 M62 84 Q72 78 82 86" fill="none" ${S2}/>` +
    `<path d="M14 70 L30 70 M10 84 L28 84 M18 56 L32 58" stroke="${css.ink}" stroke-width="5" stroke-linecap="round"/>`,
  // a beacon tower with its fire lit
  phong_hoa_dai:
    `<path d="M40 112 L50 54 L78 54 L88 112 Z" fill="${css.paperDot}" ${S}/>` +
    `<path d="M46 76 L82 76 M43 94 L85 94" fill="none" ${S2}/>` +
    `<path d="M44 54 L84 54 L84 46 L44 46 Z" fill="${css.go}" ${S2}/>` +
    `<path d="M64 46 Q40 40 50 22 Q54 32 60 30 Q58 16 68 6 Q70 22 80 26 Q88 36 64 46 Z" fill="${css.son}" ${S}/>` +
    `<path d="M64 44 Q54 38 60 30 Q64 36 68 32 Q72 40 64 44 Z" fill="${css.ngheHi}"/>`,
  // a bronze crossbow trigger: the lock box and its hooked lever
  lay_no_dong:
    `<path d="M30 40 L98 40 L98 70 L30 70 Z" fill="${css.thep}" ${S}/>` +
    `<path d="M44 40 L44 24 L56 24 L56 40 M74 40 L74 28 Q80 20 86 28 L86 40" fill="${css.ngheLo}" ${S2}/>` +
    `<path d="M60 70 L60 104 Q60 112 70 110 L76 108" fill="none" stroke="${css.ink}" stroke-width="10" stroke-linecap="round"/>` +
    `<path d="M60 70 L60 104 Q60 112 70 110 L76 108" fill="none" stroke="${css.thep}" stroke-width="5" stroke-linecap="round"/>` +
    `<circle cx="64" cy="55" r="5" fill="${css.ink}"/>`,
  // lamellar armour: rows of small plates laced together
  giap_la:
    `<path d="M30 26 L50 18 Q64 28 78 18 L98 26 L102 104 Q64 114 26 104 Z" fill="${css.cham}" ${S}/>` +
    `<path d="M30 46 L98 46 M29 64 L99 64 M28 84 L100 84" fill="none" stroke="${css.chamLo}" stroke-width="4"/>` +
    `<path d="M42 28 L42 104 M56 26 L56 108 M72 26 L72 108 M86 28 L86 104" fill="none" stroke="${css.chamHi}" stroke-width="3"/>` +
    `<path d="M50 18 Q64 28 78 18" fill="none" stroke="${css.son}" stroke-width="5" stroke-linecap="round"/>`,
  // chapter 4 — sharpened stakes rising out of the river
  coc_bach_dang:
    `<path d="M22 108 L22 46 L32 18 L42 46 L42 108 Z M54 108 L54 36 L64 8 L74 36 L74 108 Z M86 108 L86 46 L96 18 L106 46 L106 108 Z" fill="${css.go}" ${S}/>` +
    `<path d="M24 46 L40 46 M56 36 L72 36 M88 46 L104 46" fill="none" stroke="${css.goLo}" stroke-width="4"/>` +
    `<path d="M10 84 Q24 76 38 84 Q52 92 66 84 Q80 76 94 84 Q108 92 120 84 L120 116 L10 116 Z" fill="${css.cham}" ${S}/>` +
    `<path d="M18 100 Q30 94 42 100 M70 100 Q82 94 94 100" fill="none" stroke="${css.chamHi}" stroke-width="4" stroke-linecap="round"/>`,
  // the proclamation: an unrolled scroll with a red seal
  hich_tuong_si:
    `<path d="M28 22 L100 22 L100 102 L28 102 Z" fill="${css.paperDot}" ${S}/>` +
    `<rect x="18" y="14" width="92" height="12" rx="6" fill="${css.go}" ${S}/>` +
    `<rect x="18" y="98" width="92" height="12" rx="6" fill="${css.go}" ${S}/>` +
    `<path d="M88 36 L88 84 M74 36 L74 76 M60 36 L60 84 M46 36 L46 66" fill="none" ${S2}/>` +
    `<rect x="36" y="72" width="18" height="18" fill="${css.son}" ${S2}/>`,
  // a decoy boat on the waves, a straw figure and a flag aboard
  thuyen_moi:
    `<path d="M14 76 L114 76 Q104 98 82 100 L42 100 Q22 98 14 76 Z" fill="${css.go}" ${S}/>` +
    `<path d="M24 86 L104 86" fill="none" stroke="${css.goLo}" stroke-width="4"/>` +
    `<path d="M64 76 L64 20" fill="none" ${S}/>` +
    `<path d="M64 22 L92 30 L64 40 Z" fill="${css.son}" ${S2}/>` +
    `<path d="M40 76 L40 50 M30 58 L50 58" fill="none" stroke="${css.ngheLo}" stroke-width="7" stroke-linecap="round"/>` +
    `<circle cx="40" cy="44" r="7" fill="${css.nghe}" ${S2}/>` +
    `<path d="M8 110 Q24 102 40 110 Q56 118 72 110 Q88 102 104 110 Q114 116 122 110" fill="none" stroke="${css.cham}" stroke-width="5" stroke-linecap="round"/>`,
  // one mind: a round shield with three raised hands behind it
  hoi_dien_hong:
    `<path d="M34 60 L34 22 M64 52 L64 12 M94 60 L94 22" fill="none" stroke="${css.ink}" stroke-width="13" stroke-linecap="round"/>` +
    `<path d="M34 60 L34 22 M64 52 L64 12 M94 60 L94 22" fill="none" stroke="${css.nghe}" stroke-width="7" stroke-linecap="round"/>` +
    `<circle cx="64" cy="80" r="32" fill="${css.cham}" ${S}/>` +
    `<circle cx="64" cy="80" r="20" fill="none" stroke="${css.chamHi}" stroke-width="4"/>` +
    `<path d="M64 66 L68 76 L78 78 L70 84 L72 94 L64 88 L56 94 L58 84 L50 78 L60 76 Z" fill="${css.son}" ${S2}/>`,
  // an oar across the frame, blade down in the water
  mai_cheo:
    `<path d="M100 16 L48 76" fill="none" stroke="${css.ink}" stroke-width="13" stroke-linecap="round"/>` +
    `<path d="M100 16 L48 76" fill="none" stroke="${css.go}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M50 70 Q20 88 22 110 Q44 112 58 82 Z" fill="${css.go}" ${S}/>` +
    `<path d="M90 26 L98 34" fill="none" stroke="${css.son}" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="M10 104 Q26 96 42 104 M74 104 Q90 96 106 104" fill="none" stroke="${css.cham}" stroke-width="5" stroke-linecap="round"/>`,
  // an iron spear head on its shaft, a red tassel at the socket
  mui_giao_sat:
    `<path d="M64 76 L64 120" fill="none" stroke="${css.ink}" stroke-width="12" stroke-linecap="round"/>` +
    `<path d="M64 76 L64 120" fill="none" stroke="${css.go}" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="M64 8 L84 54 L72 68 L56 68 L44 54 Z" fill="${css.thep}" ${S}/>` +
    `<path d="M64 14 L64 62" fill="none" stroke="${css.ink}" stroke-width="3"/>` +
    `<path d="M56 70 L72 70 L70 80 L58 80 Z" fill="${css.ngheLo}" ${S2}/>` +
    `<path d="M58 80 Q48 92 52 104 M64 80 Q62 94 64 106 M70 80 Q80 92 76 104" fill="none" stroke="${css.son}" stroke-width="4" stroke-linecap="round"/>`,
  // chapter 5 — the forced march: a banner leaning forward, its cloth streaming back
  than_toc:
    `<path d="M40 112 L80 16" fill="none" stroke="${css.ink}" stroke-width="11" stroke-linecap="round"/>` +
    `<path d="M40 112 L80 16" fill="none" stroke="${css.go}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M78 22 L114 34 L100 46 L112 60 L70 52 Z" fill="${css.son}" ${S}/>` +
    `<path d="M10 64 L40 64 M16 80 L44 80 M8 96 L34 96" fill="none" stroke="${css.cham}" stroke-width="6" stroke-linecap="round"/>`,
  // the Lam Son ambush: three spear tips rising behind green hills
  lam_son_tu_nghia:
    `<path d="M36 70 L36 24 M64 60 L64 12 M92 70 L92 24" fill="none" stroke="${css.ink}" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="M36 70 L36 24 M64 60 L64 12 M92 70 L92 24" fill="none" stroke="${css.go}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M36 12 L42 28 L30 28 Z M64 2 L70 18 L58 18 Z M92 12 L98 28 L86 28 Z" fill="${css.thep}" ${S2}/>` +
    `<path d="M6 116 L36 64 L60 92 L84 56 L122 116 Z" fill="${css.luc}" ${S}/>` +
    `<path d="M36 64 L46 82 M84 56 L96 78" fill="none" stroke="${css.lucHi}" stroke-width="5" stroke-linecap="round"/>`,
  // a bronze gun on its wheels, flame at the muzzle
  hoa_phao:
    `<path d="M20 66 L94 40 L100 58 L28 86 Z" fill="${css.thep}" ${S}/>` +
    `<path d="M40 62 L48 82 M64 52 L72 72" fill="none" stroke="${css.ngheLo}" stroke-width="4"/>` +
    `<circle cx="44" cy="96" r="18" fill="${css.go}" ${S}/>` +
    `<circle cx="44" cy="96" r="5" fill="${css.goLo}"/>` +
    `<path d="M100 44 Q120 34 122 50 Q126 60 110 62 Q118 52 104 54 Z" fill="${css.son}" ${S2}/>` +
    `<path d="M108 48 Q114 46 114 52" fill="none" stroke="${css.ngheHi}" stroke-width="4" stroke-linecap="round"/>`,
  // an early Tet: a square banh chung tied with bamboo strips, a red envelope beside it
  an_tet_som:
    `<rect x="18" y="40" width="64" height="64" rx="4" fill="${css.luc}" ${S}/>` +
    `<path d="M40 40 L40 104 M60 40 L60 104 M18 62 L82 62 M18 82 L82 82" fill="none" stroke="${css.lucLo}" stroke-width="4"/>` +
    `<rect x="80" y="20" width="32" height="46" rx="3" fill="${css.son}" ${S}/>` +
    `<circle cx="96" cy="43" r="7" fill="${css.ngheHi}" ${S2}/>` +
    `<path d="M96 76 L96 112 M80 94 L112 94" fill="none" stroke="${css.ink}" stroke-width="13" stroke-linecap="round"/>` +
    `<path d="M96 76 L96 112 M80 94 L112 94" fill="none" stroke="${css.lucHi}" stroke-width="7" stroke-linecap="round"/>`,
  // the Thuan Thien sword, point up, a golden guard and a red tassel
  guom_thuan_thien:
    `<path d="M64 6 L74 20 L74 84 L54 84 L54 20 Z" fill="${css.chamHi}" ${S}/>` +
    `<path d="M64 14 L64 80" fill="none" stroke="${css.cham}" stroke-width="3"/>` +
    `<path d="M36 84 L92 84 L88 94 L40 94 Z" fill="${css.nghe}" ${S}/>` +
    `<path d="M64 94 L64 116" fill="none" stroke="${css.ink}" stroke-width="13" stroke-linecap="round"/>` +
    `<path d="M64 94 L64 116" fill="none" stroke="${css.go}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M70 112 Q84 116 84 124 M70 112 Q78 122 74 126" fill="none" stroke="${css.son}" stroke-width="4" stroke-linecap="round"/>`,
  // the command flag: a triangular pennant with a bordered edge
  co_lenh:
    `<path d="M30 118 L30 10" fill="none" stroke="${css.ink}" stroke-width="11" stroke-linecap="round"/>` +
    `<path d="M30 118 L30 10" fill="none" stroke="${css.go}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M34 14 L112 44 L34 74 Z" fill="${css.nghe}" ${S}/>` +
    `<path d="M42 26 L92 44 L42 62 Z" fill="${css.son}" ${S2}/>` +
    `<circle cx="30" cy="10" r="6" fill="${css.thep}" ${S2}/>`,
};

const FALLBACK =
  `<path d="M64 24 L76 52 L104 64 L76 76 L64 104 L52 76 L24 64 L52 52 Z" fill="${css.nghe}" ${S}/>`;

/** True when a dedicated pictogram exists for this id (no generic fallback). */
export function hasIcon(id: string): boolean {
  return id in PICTOGRAMS;
}

/** An energy drop in the bar's colours with two rising chevrons: a faster-regen card. */
const regenDrop = (fill: string, shade: string, chevron: string): string =>
  `<path d="M64 16 Q94 54 94 76 A30 30 0 0 1 34 76 Q34 54 64 16 Z" fill="${fill}" ${S}/>` +
  `<path d="M64 16 Q94 54 94 76 A30 30 0 0 1 64 106 Q84 78 64 16 Z" fill="${shade}" opacity="0.7"/>` +
  `<path d="M50 72 L64 58 L78 72" fill="none" stroke="${css.ink}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M50 72 L64 58 L78 72" fill="none" stroke="${chevron}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M50 92 L64 78 L78 92" fill="none" stroke="${css.ink}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M50 92 L64 78 L78 92" fill="none" stroke="${chevron}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;

/** An hourglass with the bar's colour as sand and speed lines: a shorter-cooldown card. */
const quickHourglass = (sand: string): string =>
  `<path d="M38 24 L82 24 Q82 50 60 64 Q82 78 82 104 L38 104 Q38 78 60 64 Q38 50 38 24 Z" fill="${css.da}" ${S}/>` +
  `<path d="M46 36 L74 36 Q72 52 60 58 Q48 52 46 36 Z" fill="${sand}" ${S2}/>` +
  `<path d="M60 64 L60 84" fill="none" stroke="${sand}" stroke-width="4" stroke-linecap="round"/>` +
  `<path d="M42 102 Q60 80 78 102 Z" fill="${sand}" ${S2}/>` +
  `<rect x="30" y="14" width="60" height="11" rx="4" fill="${css.go}" ${S}/>` +
  `<rect x="30" y="103" width="60" height="11" rx="4" fill="${css.go}" ${S}/>` +
  `<path d="M94 46 L110 46 M98 64 L114 64 M94 82 L110 82" fill="none" stroke="${css.ink}" stroke-width="5" stroke-linecap="round"/>`;

/** Code pictograms for card icons that no skill, item or unit art fits (see ui/cardText). */
const GLYPHS: Record<string, string> = {
  // cards-wave: the two bars (unit energy is gold, skill energy indigo) and the two cooldowns
  unitRegen: regenDrop(css.nghe, css.ngheLo, css.son),
  skillRegen: regenDrop(css.chamHi, css.cham, css.ngheHi),
  unitCooldown: quickHourglass(css.son),
  skillCooldown: quickHourglass(css.chamHi),
  // two forward chevrons and a speed line
  speed:
    `<path d="M30 40 L58 64 L30 88" fill="none" stroke="${css.ink}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M30 40 L58 64 L30 88" fill="none" stroke="${css.cham}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M62 40 L90 64 L62 88" fill="none" stroke="${css.ink}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M62 40 L90 64 L62 88" fill="none" stroke="${css.chamHi}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M96 64 L108 64" fill="none" ${S}/>`,
  // a stack of coins
  gold:
    `<ellipse cx="64" cy="90" rx="34" ry="12" fill="${css.ngheLo}" ${S}/>` +
    `<path d="M30 90 L30 78 M98 90 L98 78" fill="none" ${S}/>` +
    `<ellipse cx="64" cy="78" rx="34" ry="12" fill="${css.nghe}" ${S}/>` +
    `<path d="M30 78 L30 64 M98 78 L98 64" fill="none" ${S}/>` +
    `<ellipse cx="64" cy="64" rx="34" ry="12" fill="${css.ngheHi}" ${S}/>` +
    `<circle cx="64" cy="40" r="20" fill="${css.ngheHi}" ${S}/>` +
    `<rect x="58" y="34" width="12" height="12" fill="none" ${S2}/>`,
  // a circular arrow around a small heart-red dot
  respawn:
    `<path d="M92 46 A32 32 0 1 0 96 70" fill="none" stroke="${css.ink}" stroke-width="15" stroke-linecap="round"/>` +
    `<path d="M92 46 A32 32 0 1 0 96 70" fill="none" stroke="${css.luc}" stroke-width="8" stroke-linecap="round"/>` +
    `<path d="M80 30 L102 40 L92 60 Z" fill="${css.lucHi}" ${S2}/>` +
    `<circle cx="64" cy="64" r="11" fill="${css.son}" ${S2}/>`,
  star: FALLBACK,
};

/** True when a dedicated card glyph exists for this id (not the star fallback). */
export function hasGlyph(id: string): boolean {
  return id in GLYPHS;
}

/** 128x128 card glyph in the same paper-and-ink frame as `iconSvg`. */
export function glyphSvg(id: string): string {
  return framedSvg(`glyph_${id}`, GLYPHS[id] ?? FALLBACK);
}

/** 128x128 skill/item icon: ink circle frame on paper with one pictogram. */
export function iconSvg(id: string): string {
  return framedSvg(id, PICTOGRAMS[id] ?? FALLBACK);
}

function framedSvg(id: string, picto: string): string {
  const cid = id.replace(/\W/g, "_");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">` +
    `<circle cx="64" cy="64" r="61" fill="${css.paper}" ${S}/>` +
    `<circle cx="64" cy="64" r="55" fill="none" stroke="${css.paperDot}" stroke-width="2"/>` +
    `<g clip-path="url(#clip_${cid})">${picto}</g>` +
    `<defs><clipPath id="clip_${cid}"><circle cx="64" cy="64" r="56"/></clipPath></defs>` +
    `</svg>`
  );
}
