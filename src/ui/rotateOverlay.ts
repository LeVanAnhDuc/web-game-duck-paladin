import { TOKENS } from "../art/tokens";
import { t } from "../i18n";
import { isTouch } from "../platform/device";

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
    el.style.display = isTouch() && portrait ? "flex" : "none";
  };
  window.addEventListener("resize", update);
  window.addEventListener("orientationchange", update);
  update();
}
