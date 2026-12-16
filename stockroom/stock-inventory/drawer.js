// The assistant lives in a slide-out panel that any part of the page can open: header,
// every ✦ button, Ctrl/Cmd+K and the floating button. The panel stays mounted when closed,
// so the agents keep their conversation; closed, it is inert so Tab skips it.
export class Drawer {
  static isOpen() { return document.body.classList.contains("assistant-open"); }

  static set(open) {
    const panel = document.querySelector("#assistant");
    if (!panel) { return; }
    document.body.classList.toggle("assistant-open", open);
    panel.inert = !open;
    panel.setAttribute("aria-hidden", String(!open));
    if (open) { document.querySelector("#ns-input")?.focus({ preventScroll: true }); }
  }

  static toggle() { Drawer.set(!Drawer.isOpen()); }

  static init() {
    Drawer.set(false);
    document.querySelectorAll("[data-open-assistant]").forEach((el) => el.addEventListener("click", (e) => { e.preventDefault(); Drawer.toggle(); }));
    document.querySelector("#assistant-close")?.addEventListener("click", () => Drawer.set(false));
    document.querySelector("#scrim")?.addEventListener("click", () => Drawer.set(false));
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); Drawer.toggle(); }
      else if (e.key === "Escape" && Drawer.isOpen() && !document.querySelector("dialog[open]")) { Drawer.set(false); }
    });
  }
}
