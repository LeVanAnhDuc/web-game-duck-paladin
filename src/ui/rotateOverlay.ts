import { TOKENS } from "../art/tokens";
import { t } from "../i18n";
import { isTouch } from "../platform/device";

/** Fired on window whenever the cover appears or goes away; detail = { visible }. */
export const ROTATE_OVERLAY_EVENT = "duck:rotate-overlay";

let shown = false;

/** True while the "rotate to landscape" cover hides the game. */
export function rotateOverlayVisible(): boolean {
  return shown;
}

/** Full-screen "rotate to landscape" cover, shown only on touch devices held in portrait. */
export function installRotateOverlay(): void {
  const el = document.createElement("div");
  el.setAttribute("role", "alert");
  el.textContent = t("ui.rotate");
  Object.assign(el.style, {
    position: "fixed",
    inset: "0",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    textAlign: "center",
    zIndex: "1000",
    background: TOKENS.css.goLo,
    color: TOKENS.css.paper,
    fontFamily: `"${TOKENS.font.display}", sans-serif`,
    fontWeight: "800",
    fontSize: "28px",
  });
  document.body.appendChild(el);

  const update = (): void => {
    const portrait = window.innerHeight > window.innerWidth;
    const visible = isTouch() && portrait;
    el.style.display = visible ? "flex" : "none";
    if (visible === shown) return;
    shown = visible;
    window.dispatchEvent(new CustomEvent(ROTATE_OVERLAY_EVENT, { detail: { visible } }));
  };
  window.addEventListener("resize", update);
  window.addEventListener("orientationchange", update);
  update();
}
