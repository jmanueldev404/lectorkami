// ============================================================================
// ARCHIVO: app-shell.js
// QUÉ HACE: Construye e inicializa el marco compartido de LectorKami (menú
//           lateral fijo tipo overlay, cabecera con emblema torii y buscador,
//           cajón del Ranking Top 100 y pie de página).
// SECCIONES:
//   1. Plantillas del menú lateral, cabecera con emblema Torii y pie de página
//   2. Montaje del marco e inicialización de controladores compartidos
// ============================================================================

import { initColombiaClock } from "./colombia-clock.js";
import { initHeader } from "./topbar-search.js";
import { initSidebar } from "./sidebar.js";
import { initRankingDrawer } from "./ranking-drawer.js";
import { CURRENT_RELEASE } from "../data/releases.js";
import { APP_CONFIG } from "../config.js";

// === SECCIÓN 1: PLANTILLAS DEL MARCO COMPARTIDO ===
function buildSidebarHtml() {
  return `
    <div class="sidebar-top-block">
      <div class="sidebar-brand" id="sidebarHeaderSlot">
        <span class="sidebar-label sidebar-menu-heading">Menú</span>
        <button
          type="button"
          id="sidebarToggleBtn"
          class="sidebar-toggle-btn"
          aria-label="Expandir menú"
          title="Expandir / Colapsar menú"
          aria-controls="appSidebar"
          aria-expanded="false"
        >
          <span class="ui-icon icon icon--menu" aria-hidden="true"></span>
        </button>
      </div>

      <nav id="appSidebar" class="sidebar-nav" aria-label="Navegación principal">
        <a href="./index.html" class="sidebar-link" title="Inicio">
          <span class="sidebar-icon icon icon--home" aria-hidden="true"></span>
          <span class="sidebar-label">Inicio</span>
        </a>
        <a href="./works.html" class="sidebar-link" title="Catálogo">
          <span class="sidebar-icon icon icon--catalog" aria-hidden="true"></span>
          <span class="sidebar-label">Catálogo</span>
        </a>
        <a href="./scans.html" class="sidebar-link" title="Scanlations">
          <span class="sidebar-icon icon icon--scanlations" aria-hidden="true"></span>
          <span class="sidebar-label">Scanlations</span>
        </a>
        <a href="./updates.html" class="sidebar-link" title="Novedades">
          <span class="sidebar-icon icon icon--updates" aria-hidden="true"></span>
          <span class="sidebar-label">Novedades</span>
        </a>
      </nav>
    </div>

    <div class="sidebar-footer">
      <div class="sidebar-clock-card" title="Hora actual en Colombia (America/Bogota)" aria-label="Reloj del santuario">
        <span class="sidebar-clock-icon icon icon--clock" aria-hidden="true"></span>
        <time id="colombiaClock" class="sidebar-clock-time">
          <span data-clock-part="hour">--</span>:<span data-clock-part="minute">--</span><span class="sidebar-clock-seconds">:<span data-clock-part="second">--</span></span>
          <span data-clock-part="dayPeriod">AM</span>
        </time>
        <span class="sidebar-label sidebar-clock-zone">Hora local</span>
      </div>
    </div>
  `;
}

function buildHeaderHtml() {
  return `
    <div class="app-header-inner">
      <div class="header-brand-group">
        <button
          type="button"
          id="mobileSidebarToggleBtn"
          class="mobile-sidebar-toggle"
          aria-label="Abrir o cerrar menú lateral"
          aria-controls="appSidebar"
          aria-expanded="false"
        >
          <span class="ui-icon icon icon--menu" aria-hidden="true"></span>
        </button>

        <a href="./index.html" class="brand-home-link">
          <img class="brand-torii-logo" src="./assets/icons/brand/kami-torii.svg" width="26" height="26" alt="" aria-hidden="true" />
          <span class="brand-wordmark">
            <span class="brand-title">LectorKami</span>
            <span class="brand-subtitle">SANTUARIO</span>
          </span>
        </a>
      </div>

      <div class="header-right">
        <div class="header-search-menu">
          <button
            id="headerSearchToggleBtn"
            type="button"
            class="header-icon-btn"
            aria-label="Buscar títulos o autores"
            aria-controls="headerSearchPopover"
            aria-expanded="false"
            title="Buscar"
          >
            <span class="icon icon--search" style="width: 18px; height: 18px;" aria-hidden="true"></span>
          </button>

          <div id="headerSearchPopover" class="header-search-popover" hidden>
            <form id="headerSearchForm" role="search" class="header-search-form">
              <span class="header-search-leading icon icon--search" aria-hidden="true"></span>
              <input
                type="search"
                id="headerSearchInput"
                class="header-search"
                placeholder="Buscar títulos, autores..."
                aria-label="Buscar títulos o autores"
              />
              <button type="submit" class="header-search-btn" aria-label="Buscar">
                <span class="icon icon--arrow-right" style="width: 15px; height: 15px;" aria-hidden="true"></span>
              </button>
            </form>
          </div>
        </div>

        <button
          id="rankingDrawerOpenBtn"
          type="button"
          class="header-icon-btn is-gold"
          aria-label="Abrir Ranking Top 100"
          aria-controls="rankingDrawer"
          aria-expanded="false"
          title="Ranking Top 100"
        >
          <span class="icon icon--trophy" style="width: 18px; height: 18px;" aria-hidden="true"></span>
        </button>

        <div id="headerAuthActions" class="header-auth-buttons">
          <a href="./login.html" class="btn-outline-accent">Iniciar sesión</a>
          <a href="./register.html" class="btn-solid-accent">Registrarse</a>
        </div>
      </div>
    </div>
  `;
}

function buildFooterHtml() {
  const links = APP_CONFIG.communityLinks;
  return `
    <div class="app-footer-inner">
      <div class="app-footer-brand">
        <a href="./index.html" class="app-footer-wordmark">Lector<span>Kami</span></a>
        <p>El santuario de la lectura.<br />Historias para leer, una comunidad para compartir.</p>
      </div>
      <nav class="app-footer-links" aria-label="Explorar LectorKami">
        <strong>Explorar</strong>
        <a href="./index.html">Inicio</a>
        <a href="./works.html">Catálogo</a>
        <a href="./scans.html">Scanlations</a>
        <a href="./updates.html">Novedades v${CURRENT_RELEASE.version}</a>
      </nav>
      <div class="app-footer-community">
        <strong>Comunidad y contacto</strong>
        <a href="${links.discord}" target="_blank" rel="noopener noreferrer">Discord</a>
        <div class="app-footer-socials" aria-label="Redes sociales">
          <a href="${links.instagram}" target="_blank" rel="noopener noreferrer">Instagram</a>
          <a href="${links.tiktok}" target="_blank" rel="noopener noreferrer">TikTok</a>
        </div>
        <a href="mailto:${links.email}">${links.email}</a>
      </div>
    </div>
    <div class="app-footer-bottom">© ${new Date().getFullYear()} LectorKami · El santuario de la lectura</div>
  `;
}

// === SECCIÓN 2: MONTAJE E INICIALIZACIÓN ===
export function initPageShell() {
  const sidebarMount = document.getElementById("appSidebarMount");
  if (sidebarMount) sidebarMount.innerHTML = buildSidebarHtml();

  const headerMount = document.getElementById("appHeaderMount");
  if (headerMount) headerMount.innerHTML = buildHeaderHtml();

  const footerMount = document.getElementById("appFooterMount");
  if (footerMount) footerMount.innerHTML = buildFooterHtml();

  initSidebar();
  initHeader();
  initColombiaClock();
  initRankingDrawer();
}
