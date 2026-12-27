// Construye e inicializa el marco compartido de LectorKami (menú lateral fijo tipo overlay, cabecera con emblema torii y buscador, cajón de Top ranking y pie de página).

import { initColombiaClock } from "./colombia-clock.js";
import { initHeader } from "./header-search.js";
import { initSidebar } from "./sidebar.js";
import { initRankingDrawer } from "./ranking-drawer.js";
import { CURRENT_RELEASE } from "../data/releases.js";
import { APP_CONFIG } from "../config.js";

// Plantillas del marco compartido
function buildSidebarHtml() {
  return `
    <div class="sidebar-top-block">
      <div class="sidebar-brand" id="sidebarHeaderSlot">
        <a href="./index.html" class="sidebar-brand-link" aria-label="LectorKami, santuario de la lectura" title="LectorKami · Santuario de la lectura">
          <img class="sidebar-brand-logo" src="./assets/logo.svg" width="26" height="26" alt="" aria-hidden="true" />
          <span class="sidebar-brand-wordmark">
            <span class="sidebar-brand-title">Lector<span class="brand-title-accent">Kami</span></span>
            <span class="sidebar-brand-subtitle">SANTUARIO</span>
          </span>
        </a>
        <button
          type="button"
          id="sidebarToggleBtn"
          class="sidebar-toggle-btn"
          aria-label="Expandir o contraer menú"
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
          <span class="brand-wordmark">
            <span class="brand-title">Lector<span class="brand-title-accent">Kami</span></span>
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
            <span class="icon icon--search icon--18" aria-hidden="true"></span>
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
                <span class="icon icon--arrow-right icon--15" aria-hidden="true"></span>
              </button>
            </form>
          </div>
        </div>

        <button
          id="rankingDrawerOpenBtn"
          type="button"
          class="header-icon-btn is-gold"
          aria-label="Abrir Top ranking"
          aria-controls="rankingDrawer"
          aria-expanded="false"
          title="Top ranking"
        >
          <span class="icon icon--trophy icon--18" aria-hidden="true"></span>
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
        <div class="app-footer-brand-row">
          <a href="./index.html" class="app-footer-brand-mark" aria-label="LectorKami, santuario de la lectura">
            <img class="app-footer-logo" src="./assets/logo.svg" width="34" height="34" alt="" aria-hidden="true" />
            <span class="app-footer-brand-copy">
              <span class="app-footer-wordmark">Lector<span>Kami</span></span>
              <span class="app-footer-subtitle">SANTUARIO</span>
            </span>
          </a>
          <span class="app-footer-creator-mark" aria-label="Creado por MD Studios">
            <span class="app-footer-creator-label">Desarrollado por</span>
            <img class="app-footer-creator-logo" src="./assets/md-studio.png" width="20" height="20" alt="" aria-hidden="true" />
            <a class="app-footer-creator-name" href="https://md-studio.pages.dev" target="_blank" rel="noopener noreferrer">MD Studios</a>
          </span>
        </div>
        <p>Historias para leer, una comunidad para compartir.</p>
      </div>
      <nav class="app-footer-links" aria-label="Explorar LectorKami">
        <strong>Explorar</strong>
        <a href="./index.html">Inicio</a>
        <a href="./works.html">Catálogo</a>
        <a href="./scans.html">Scanlations</a>
        <a href="./updates.html">Novedades v${CURRENT_RELEASE.version}</a>
      </nav>
      <nav class="app-footer-links" aria-label="Información legal">
        <strong>Legal</strong>
        <a href="./legal.html#terminos">Términos de uso</a>
        <a href="./legal.html#privacidad">Privacidad</a>
        <a href="./legal.html#cookies">Cookies</a>
        <a href="./legal.html#dmca">Derechos de autor</a>
      </nav>
      <div class="app-footer-community">
        <strong>Comunidad y contacto</strong>
        <a class="app-footer-link-item" href="${links.discord}" target="_blank" rel="noopener noreferrer">
          <span class="icon icon--discord icon--15" aria-hidden="true"></span>
          <span>Discord</span>
        </a>
        <div class="app-footer-socials" aria-label="Redes sociales">
          <a class="app-footer-link-item" href="${links.instagram}" target="_blank" rel="noopener noreferrer">
            <span class="icon icon--instagram icon--15" aria-hidden="true"></span>
            <span>Instagram</span>
          </a>
          <a class="app-footer-link-item" href="${links.tiktok}" target="_blank" rel="noopener noreferrer">
            <span class="icon icon--tiktok icon--15" aria-hidden="true"></span>
            <span>TikTok</span>
          </a>
        </div>
        <a class="app-footer-link-item" href="mailto:${links.email}">
          <span class="icon icon--mail icon--15" aria-hidden="true"></span>
          <span>${links.email}</span>
        </a>
      </div>
    </div>
    <div class="app-footer-bottom">© ${new Date().getFullYear()} LectorKami · El santuario de la lectura</div>
  `;
}

// Montaje e inicialización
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
