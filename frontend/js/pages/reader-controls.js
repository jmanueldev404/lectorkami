// Controles de interfaz del lector: ajustes, ancho, barra superior, pantalla completa y teclado.

import { appUrl } from "../core/helpers.js";
import {
  getReaderModePreference,
  getReaderTopbarPreference,
  saveReaderModePreference,
  saveReaderTopbarPreference,
} from "../core/session.js";

// Conecta ajustes, barra, pantalla completa y teclas.
export function initReaderControls({
  pagesContainer,
  readerApp,
  readerTopbar,
  settingsToggle,
  settingsPanel,
  settingsClose,
  fullscreenToggle,
  prevChapterControl,
  nextChapterControl,
  modeButtons,
  topbarButtons,
  workSlug,
}) {
  let prevChapterHref = "";
  let nextChapterHref = "";

  function closeSettings() {
    settingsPanel.hidden = true;
    settingsToggle.setAttribute("aria-expanded", "false");
  }

  settingsToggle.addEventListener("click", () => {
    const isOpen = settingsToggle.getAttribute("aria-expanded") === "true";
    settingsToggle.setAttribute("aria-expanded", String(!isOpen));
    settingsPanel.hidden = isOpen;
    if (!isOpen) readerTopbar.classList.remove("is-hidden");
  });

  settingsClose.addEventListener("click", closeSettings);

  document.addEventListener("click", (event) => {
    if (
      !settingsPanel.hidden &&
      !settingsPanel.contains(event.target) &&
      !settingsToggle.contains(event.target)
    ) closeSettings();
  });

  function updateFullscreenButton() {
    const isFullscreen = Boolean(document.fullscreenElement);
    fullscreenToggle.setAttribute(
      "aria-label",
      isFullscreen ? "Salir de pantalla completa" : "Activar pantalla completa",
    );
    fullscreenToggle.title = isFullscreen ? "Salir de pantalla completa" : "Pantalla completa";
  }

  fullscreenToggle.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // El lector sigue disponible si el navegador bloquea pantalla completa.
    }
  });
  document.addEventListener("fullscreenchange", updateFullscreenButton);

  function applyReaderMode(mode) {
    const selectedMode = ["wide", "webtoon"].includes(mode) ? "complete" : mode;
    pagesContainer.classList.remove("mode-compact", "mode-wide");
    if (selectedMode === "compact") pagesContainer.classList.add("mode-compact");
    if (selectedMode === "complete") pagesContainer.classList.add("mode-wide");

    modeButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.readerMode === selectedMode));
    });
  }

  applyReaderMode(getReaderModePreference());
  modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.readerMode || "standard";
      saveReaderModePreference(mode);
      applyReaderMode(mode);
    });
  });

  function applyTopbarBehavior(behavior) {
    readerApp.classList.toggle("reader-app--auto-hide", behavior === "auto-hide");
    readerTopbar.classList.remove("is-hidden");
    topbarButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.readerTopbar === behavior));
    });
  }

  let topbarBehavior = getReaderTopbarPreference();
  let lastScrollY = window.scrollY;
  applyTopbarBehavior(topbarBehavior);
  topbarButtons.forEach((button) => {
    button.addEventListener("click", () => {
      topbarBehavior = button.dataset.readerTopbar || "fixed";
      saveReaderTopbarPreference(topbarBehavior);
      applyTopbarBehavior(topbarBehavior);
    });
  });

  window.addEventListener("scroll", () => {
    if (topbarBehavior !== "auto-hide" || !settingsPanel.hidden) return;
    const currentScrollY = window.scrollY;
    if (currentScrollY < 60 || currentScrollY < lastScrollY - 4) {
      readerTopbar.classList.remove("is-hidden");
    } else if (currentScrollY > lastScrollY + 4) {
      readerTopbar.classList.add("is-hidden");
    }
    lastScrollY = currentScrollY;
  }, { passive: true });

  function buildChapterHref(targetChapterId) {
    const params = new URLSearchParams({ chapter: String(targetChapterId) });
    if (workSlug) params.set("work", workSlug);
    return appUrl(`pages/reader.html?${params.toString()}`);
  }

  function setChapterNav(prevChapter, nextChapter) {
    prevChapterHref = prevChapter ? buildChapterHref(prevChapter.id) : "";
    nextChapterHref = nextChapter ? buildChapterHref(nextChapter.id) : "";

    [
      [prevChapterControl, prevChapter, prevChapterHref, "Capítulo anterior"],
      [nextChapterControl, nextChapter, nextChapterHref, "Capítulo siguiente"],
    ].forEach(([control, chapter, href, label]) => {
      if (!chapter) {
        control.removeAttribute("href");
        control.classList.add("is-disabled");
        control.setAttribute("aria-disabled", "true");
        control.setAttribute("aria-label", `No hay ${label.toLowerCase()}`);
        control.removeAttribute("title");
        return;
      }

      control.href = href;
      control.classList.remove("is-disabled");
      control.removeAttribute("aria-disabled");
      control.setAttribute("aria-label", label);
      control.title = `Capítulo ${chapter.chapter_number}`;
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !settingsPanel.hidden) {
      closeSettings();
      settingsToggle.focus();
      return;
    }

    const activeTag = document.activeElement?.tagName;
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      document.activeElement?.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(activeTag)
    ) return;

    if (event.key === "ArrowLeft" && prevChapterHref) {
      event.preventDefault();
      window.location.assign(prevChapterHref);
    } else if (event.key === "ArrowRight" && nextChapterHref) {
      event.preventDefault();
      window.location.assign(nextChapterHref);
    }
  });

  return { setChapterNav };
}
