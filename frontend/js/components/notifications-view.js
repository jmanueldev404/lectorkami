// Plantillas y helpers puros del menú de notificaciones.

import { escapeHtml } from "../utils/html-url-helpers.js";

export function buildNotificationMenuHtml() {
  return `
    <div class="notification-menu">
      <button
        type="button"
        id="notificationMenuButton"
        class="header-icon-btn notification-menu-button"
        aria-label="Abrir notificaciones"
        aria-controls="notificationPanel"
        aria-expanded="false"
      >
        <span class="icon icon--bell icon--18" aria-hidden="true"></span>
        <span id="notificationUnreadBadge" class="notification-unread-badge" hidden></span>
      </button>

      <section id="notificationPanel" class="notification-panel" aria-label="Notificaciones" hidden>
        <header class="notification-panel-header">
          <div class="notification-panel-title">
            <span class="icon icon--bell notification-panel-icon" aria-hidden="true"></span>
            <h2>Notificaciones</h2>
          </div>
          <div class="notification-panel-actions">
            <button type="button" data-mark-all-read>Marcar todo leído</button>
            <button type="button" class="is-destructive" data-delete-all>Eliminar todo</button>
          </div>
        </header>

        <div class="notification-tabs" role="tablist" aria-label="Tipo de notificación">
          <button type="button" role="tab" data-notification-tab="system" aria-selected="false">
            Sistema <span data-unread-category="system" hidden></span>
          </button>
          <button type="button" role="tab" data-notification-tab="activity" aria-selected="true">
            Actividad <span data-unread-category="activity" hidden></span>
          </button>
        </div>

        <div id="notificationList" class="notification-list" role="tabpanel" aria-live="polite"></div>
      </section>
    </div>
  `;
}

export function getNotificationCategory(notification) {
  if (notification.category === "system" || notification.category === "activity") {
    return notification.category;
  }
  return ["system", "report_resolved"].includes(notification.type) ? "system" : "activity";
}

export function getNotificationHref(linkUrl) {
  if (!linkUrl) return "";
  try {
    const url = new URL(linkUrl, window.location.origin);
    if (url.origin !== window.location.origin) return "";

    const chapterLink = url.pathname.match(/^\/works\/([^/]+)\/chapters\/(\d+)\/?$/);
    if (chapterLink) {
      return `./reader.html?chapter=${encodeURIComponent(chapterLink[2])}&work=${encodeURIComponent(chapterLink[1])}`;
    }

    const workLink = url.pathname.match(/^\/works\/([^/]+)\/?$/);
    if (workLink) return `./work-detail.html?slug=${encodeURIComponent(workLink[1])}`;

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "";
  }
}

export function formatNotificationDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("es-CO", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Bogota",
  });
}

export function buildNotificationListHtml({
  notifications,
  selectedCategory,
  isLoading,
  errorMessage,
}) {
  if (isLoading) {
    const rows = Array.from(
      { length: 4 },
      () => '<div class="notification-skeleton-row"><span></span><span><i></i><i></i></span></div>',
    ).join("");
    return `<div class="notification-skeleton-list" aria-hidden="true">${rows}</div>`;
  }

  if (errorMessage) {
    return `<p class="notification-empty-state is-error" role="alert">${escapeHtml(errorMessage)}</p>`;
  }

  const visible = notifications.filter(
    (notification) => getNotificationCategory(notification) === selectedCategory,
  );

  if (!visible.length) {
    const emptyMessage =
      selectedCategory === "system"
        ? "Todavía no hay notificaciones del sistema."
        : "Todavía no hay actividad.";
    return `<p class="notification-empty-state"><span class="icon icon--bell" aria-hidden="true"></span>${emptyMessage}</p>`;
  }

  return visible
    .map((notification) => {
      const href = getNotificationHref(notification.link_url);
      const tagName = href ? "a" : "div";
      const destination = href ? `href="${escapeHtml(href)}"` : "";
      const typeMark =
        notification.type === "new_chapter"
          ? '<span class="icon icon--catalog" aria-hidden="true"></span>'
          : notification.type === "system"
            ? '<span class="icon icon--bell" aria-hidden="true"></span>'
            : notification.type === "mention"
              ? "@"
              : '<span class="icon icon--updates" aria-hidden="true"></span>';
      const unreadClass = notification.is_read ? "" : " is-unread";

      return `
        <article class="notification-item${unreadClass}" data-notification-id="${notification.id}">
          <${tagName} class="notification-item-main" ${destination}>
            <span class="notification-item-mark" aria-hidden="true">${typeMark}</span>
            <span class="notification-item-copy">
              <strong>${escapeHtml(notification.title)}</strong>
              ${notification.message ? `<span>${escapeHtml(notification.message)}</span>` : ""}
              <time datetime="${escapeHtml(notification.created_at)}">${escapeHtml(formatNotificationDate(notification.created_at))}</time>
            </span>
          </${tagName}>
          <span class="notification-item-actions">
            ${notification.is_read
              ? '<span class="notification-read-label">Leída</span>'
              : '<button type="button" class="notification-mark-read" data-mark-notification-read aria-label="Marcar como leída" title="Marcar como leída"><span class="icon icon--check" aria-hidden="true"></span></button>'}
            <button type="button" class="notification-delete-one" data-delete-notification aria-label="Eliminar notificación" title="Eliminar notificación"><span class="icon icon--trash" aria-hidden="true"></span></button>
          </span>
          ${notification.is_read ? "" : '<span class="notification-unread-dot" aria-label="Sin leer"></span>'}
        </article>
      `;
    })
    .join("");
}
