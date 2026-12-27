// Controla la página legal (legal.html): enlaces de contacto e índice activo.

import { initPageShell } from "../components/app-shell.js";
import { APP_CONFIG } from "../config.js";

initPageShell();

const contactEmail = APP_CONFIG.communityLinks.email;
document.querySelectorAll("[data-legal-email]").forEach((el) => {
  const subject = el.dataset.legalSubject;
  const mailto = `mailto:${contactEmail}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
  if (el.tagName === "A") {
    el.textContent = contactEmail;
    el.setAttribute("href", mailto);
    return;
  }

  const link = document.createElement("a");
  link.href = mailto;
  link.textContent = contactEmail;
  el.replaceWith(link);
});

const nav = document.getElementById("legalNav");
if (nav) {
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const sections = links
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  function setActive(sectionId) {
    links.forEach((link) => {
      const active = link.hash === `#${sectionId}`;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }

  if (window.location.hash) {
    setActive(window.location.hash.slice(1));
  } else if (sections[0]) {
    setActive(sections[0].id);
  }

  if ("IntersectionObserver" in window && sections.length > 1) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-18% 0px -65% 0px", threshold: 0 },
    );
    sections.forEach((section) => observer.observe(section));
  }

  nav.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    setActive(link.hash.slice(1));
  });
}
