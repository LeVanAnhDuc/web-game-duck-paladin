/**
 * Where the Gemini sparkle sits on each staged AI image (design chapters-4-5 §3.1), source px of
 * the file in assets/staging as generated. Hand-measured: the star was found by eye on each
 * image, then its light pixels were boxed against the row background and padded by ~3 px for
 * the anti-aliased fringe. `pnpm art:stage` erases these rects (patchRegion) on the way to
 * assets/incoming; the staged originals are never edited. A file may list several rects (applied in order) where the art runs into the star.
 * Images not listed carry no star
 * (the 1254 px ChatGPT ones: hoa_ho, nghia_quan_lamson, minh_giao, minh_hoathuong, thanh_ky).
 */

/** The star on every 1024 x 1024 Gemini character: light pixels at x 882-925, y 880-927. */
const STAR_1024: [number, number, number, number] = [878, 877, 52, 54];

export const WATERMARKS: ReadonlyArray<{ file: string; rect: [number, number, number, number] }> = [
  // 1344 x 756: the star lies on the water, light pixels at x 1200-1248, y 611-660
  { file: "backgrounds/river_far.png", rect: [1198, 609, 53, 54] },
  { file: "heroes/leloi_full.png", rect: STAR_1024 },
  { file: "heroes/ngoquyen_full.png", rect: STAR_1024 },
  { file: "heroes/quangtrung_full.png", rect: STAR_1024 },
  { file: "heroes/tranhungdao_full.png", rect: STAR_1024 },
  { file: "units/linh_dong_coc_full.png", rect: STAR_1024 },
  { file: "units/sat_that_full.png", rect: STAR_1024 },
  { file: "units/tayson_vong_full.png", rect: STAR_1024 },
  { file: "units/thuy_binh_thuyen_nhe_full.png", rect: STAR_1024 },
  { file: "units/thuy_binh_tran_full.png", rect: STAR_1024 },
  { file: "units/voi_tayson_full.png", rect: STAR_1024 },
  { file: "enemies/minh_tuongtrong_full.png", rect: STAR_1024 },
  // the ship's shadow runs into the star's top arm: rows below the shadow get the full rect, the
  // rows beside it a 2-row staircase starting 2 px right of the shadow edge (the arm's tip over the
  // shadow itself, rows 877-882, is left as painted)
  { file: "enemies/namhan_thuyen_full.png", rect: [878, 899, 52, 31] },
  { file: "enemies/namhan_thuyen_full.png", rect: [878, 895, 52, 4] },
  { file: "enemies/namhan_thuyen_full.png", rect: [882, 893, 48, 2] },
  { file: "enemies/namhan_thuyen_full.png", rect: [888, 891, 42, 2] },
  { file: "enemies/namhan_thuyen_full.png", rect: [894, 889, 36, 2] },
  { file: "enemies/namhan_thuyen_full.png", rect: [899, 887, 31, 2] },
  { file: "enemies/namhan_thuyen_full.png", rect: [902, 885, 28, 2] },
  { file: "enemies/namhan_thuyen_full.png", rect: [905, 883, 25, 2] },
  { file: "enemies/namhan_thuy_full.png", rect: STAR_1024 },
  { file: "enemies/namhan_trong_full.png", rect: STAR_1024 },
  { file: "enemies/nguyen_khien_full.png", rect: STAR_1024 },
  { file: "enemies/nguyen_kycung_full.png", rect: STAR_1024 },
  { file: "enemies/nguyen_nguyensoai_full.png", rect: STAR_1024 },
  // the horse's shadow reaches x 885 under the star's bottom arm: those rows start right of it
  { file: "enemies/nguyen_thietky_full.png", rect: [878, 877, 52, 40] },
  { file: "enemies/nguyen_thietky_full.png", rect: [889, 917, 41, 13] },
  { file: "enemies/nguyen_vanho_full.png", rect: STAR_1024 },
  { file: "enemies/thanh_dedoc_full.png", rect: STAR_1024 },
  { file: "enemies/thanh_khienmay_full.png", rect: STAR_1024 },
  { file: "enemies/thanh_phao_full.png", rect: STAR_1024 },
  { file: "enemies/thanh_tongdoc_full.png", rect: STAR_1024 },
];
