// Carga la ficha pública de un equipo scanlation (scan.html).

import { fetchScanGroupBySlug } from "../api/scans.js";
import { loadLayout } from "../layout/loader.js";
import { appUrl, safeHttpUrl, cloneTemplate, getFriendlyErrorMessage } from "../core/helpers.js";

// Inicialización y enlaces seguros
loadLayout();

const container = document.getElementById("scanGroupContent");
const slug = new URLSearchParams(window.location.search).get("slug");

container.setAttribute("aria-busy", "true");

// Crea un enlace externo seguro.
function externalLink(url, label) {
  const safeUrl = safeHttpUrl(url);
  if (!safeUrl) return "";
  const link = cloneTemplate("templateTeamLink");
  link.href = safeUrl;
  link.textContent = label;
  return link;
}

// Formatea una fecha en español de Colombia.
function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

// Renderizado y consulta por slug
function renderScanGroup(group) {
  const detail = cloneTemplate("templateScanTeamDetail");
  const safeBanner = safeHttpUrl(group.banner_url);
  const safeLogo = safeHttpUrl(group.logo_url);
  setImage(detail.querySelector(".scan-group-banner"), safeBanner);
  setImage(detail.querySelector(".scan-group-logo"), safeLogo);
  detail.querySelector("[data-name]").textContent = group.name || "";
  detail.querySelector("[data-slug]").textContent = `@${group.slug || ""}`;
  detail.querySelector("[data-description]").textContent = group.description || "Este equipo aún no agregó una descripción.";
  detail.querySelector("[data-verified]").hidden = !group.is_verified;

  const createdDate = formatDate(group.created_at);
  const updatedDate = formatDate(group.updated_at);
  const dates = detail.querySelector("[data-dates]");
  dates.hidden = !createdDate && !updatedDate;
  detail.querySelector("[data-created]").textContent = createdDate ? `En LectorKami desde ${createdDate}` : "";
  const updated = detail.querySelector("[data-updated]");
  updated.textContent = updatedDate && updatedDate !== createdDate ? `Actualizado ${updatedDate}` : "";
  detail.querySelector("[data-date-separator]").hidden = !(createdDate && updated.textContent);

  const links = [
    externalLink(group.website_url, "Visitar sitio"),
    externalLink(group.discord_url, "Comunidad"),
    externalLink(group.donation_url, "Apoyar al equipo"),
  ]
    .filter(Boolean);
  const linksContainer = detail.querySelector("[data-links]");
  linksContainer.hidden = !links.length;
  linksContainer.replaceChildren(...links);

  const members = group.members || [];
  detail.querySelector("[data-member-count]").textContent = String(members.length);
  const memberList = detail.querySelector("[data-members]");
  detail.querySelector("[data-empty-members]").hidden = members.length > 0;
  memberList.hidden = members.length === 0;
  memberList.replaceChildren(...members.map(createMemberElement));
  container.replaceChildren(detail);
}

// Muestra una imagen o su fallback.
function setImage(slot, url) {
  const image = slot.querySelector("img");
  const fallback = slot.querySelector("span");
  image.hidden = !url;
  fallback.hidden = Boolean(url);
  if (url) image.src = url;
}

// Rellena la tarjeta de un integrante del equipo.
function createMemberElement(member) {
  const item = cloneTemplate("templateScanMember");
  const username = member.user?.username || "";
  const profileLink = item.querySelector("[data-profile-link]");
  const staticProfile = item.querySelector("[data-static-profile]");
  profileLink.hidden = !username;
  staticProfile.hidden = Boolean(username);
  const content = username ? profileLink : staticProfile;
  if (username) profileLink.href = appUrl(`pages/account/profile.html?username=${encodeURIComponent(username)}`);
  content.querySelector("[data-name]").textContent = username || "Integrante";
  content.querySelector("[data-role]").textContent = member.scan_role?.display_name || "Integrante";
  content.querySelector("[data-verified]").hidden = !member.user?.is_verified;
  const joinedDate = formatDate(member.joined_at);
  const joined = content.querySelector("[data-joined]");
  joined.hidden = !joinedDate;
  joined.textContent = joinedDate ? `Desde ${joinedDate}` : "";
  setImage(content.querySelector(".scan-member-avatar"), safeHttpUrl(member.user?.avatar_url));
  return item;
}

// Carga la ficha pública del equipo scan.
async function loadScanGroup() {
  if (!slug) {
    const message = document.createElement("p");
    message.className = "page-status is-error";
    message.textContent = "No encontramos el equipo solicitado.";
    container.replaceChildren(message);
    container.removeAttribute("aria-busy");
    return;
  }

  try {
    const group = await fetchScanGroupBySlug(slug);
    document.title = `${group.name} — LectorKami`;
    renderScanGroup(group);
    container.removeAttribute("aria-busy");
  } catch (error) {
    const message = document.createElement("p");
    message.className = "page-status is-error";
    message.textContent = getFriendlyErrorMessage(error);
    container.replaceChildren(message);
    container.removeAttribute("aria-busy");
  }
}

loadScanGroup();
