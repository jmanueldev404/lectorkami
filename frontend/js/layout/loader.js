// Carga los bloques HTML compartidos y conecta sus interacciones.

import { initColombiaClock } from "./clock.js";
import { initHeader } from "./header.js";
import { initSidebar } from "./sidebar.js";
import { initRankingDrawer } from "./ranking.js";
import { CURRENT_RELEASE } from "../core/releases.js";
import { APP_CONFIG } from "../config.js";
import { appUrl } from "../core/helpers.js";

const TEMPLATE_PATHS = {
  sidebar: "layout/sidebar.html",
  header: "layout/header.html",
  footer: "layout/footer.html",
  ranking: "layout/ranking.html",
};

// Ajusta rutas relativas dentro de un fragmento HTML.
function resolveTemplateUrls(rootNode) {
  rootNode.querySelectorAll("[href^='./'], [src^='./']").forEach((el) => {
    if (el.hasAttribute("href")) {
      const value = el.getAttribute("href");
      if (value.startsWith("./")) el.setAttribute("href", appUrl(value));
    }
    if (el.hasAttribute("src")) {
      const value = el.getAttribute("src");
      if (value.startsWith("./")) el.setAttribute("src", appUrl(value));
    }
  });
}

// Descarga e inserta un bloque HTML compartido.
async function loadSharedTemplate(name) {
  const mountPoint = document.querySelector(`[data-template="${name}"]`);
  const templatePath = TEMPLATE_PATHS[name];
  if (!mountPoint || !templatePath) return;

  const response = await fetch(appUrl(templatePath));
  if (!response.ok) throw new Error(`No se pudo cargar ${templatePath}`);

  const parsedDoc = new DOMParser().parseFromString(await response.text(), "text/html");
  resolveTemplateUrls(parsedDoc.body);
  const fragment = document.createDocumentFragment();
  parsedDoc.body.childNodes.forEach((node) => fragment.append(document.importNode(node, true)));
  mountPoint.replaceWith(fragment);
}

// Carga sidebar, header, footer y ranking.
export async function loadLayout() {
  try {
    await Promise.all(["sidebar", "header", "footer", "ranking"].map(loadSharedTemplate));
  } catch (error) {
    console.error("No se pudo cargar el marco de la aplicación.", error);
    return;
  }

  const footer = document.getElementById("appFooter");
  const currentVersion = footer?.querySelector("[data-current-version]");
  const currentYear = footer?.querySelector("[data-current-year]");
  if (currentVersion) currentVersion.textContent = CURRENT_RELEASE.version;
  if (currentYear) currentYear.textContent = String(new Date().getFullYear());
  footer?.querySelectorAll("[data-community-link]").forEach((link) => {
    const key = link.dataset.communityLink;
    const value = APP_CONFIG.communityLinks[key] || "";
    link.href = key === "email" ? `mailto:${value}` : value;
    if (key === "email") footer.querySelector("[data-community-email]").textContent = value;
  });

  initSidebar();
  initHeader();
  initColombiaClock();
  initRankingDrawer();
}
