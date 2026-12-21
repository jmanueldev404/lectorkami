// ============================================================================
// ARCHIVO: notifications-menu.js
// QUÉ HACE: Renderiza la campana de notificaciones, sus pestañas (Sistema y
//           Actividad), conteo en vivo y acciones de lectura o borrado.
// SECCIONES:
//   1. Montaje del botón y panel de notificaciones
//   2. Clasificación, formato de fechas y renderizado de lista
//   3. Carga periódica y manejo de eventos del usuario
// ============================================================================

import {
  deleteAllNotifications,
  deleteNotification,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications-api.js";
import { escapeHtml } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// === SECCIÓN 1: MONTAJE DEL BOTÓN Y PANEL ===
export function initNotificationMenu(container) {
  container.insertAdjacentHTML(
    "afterbegin",
    `
      <div class="notification-menu">
        <button
          type="button"
          id="notificationMenuButton"
          class="header-icon-btn notification-menu-button"
          aria-label="Abrir notificaciones"
          aria-controls="notificationPanel"
          aria-expanded="false"
        >
          <span class="icon icon--bell" style="width: 18px; height: 18px;" aria-hidden="true"></span>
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
    `,
  );

  const menu = container.querySelector(".notification-menu");
  const button = container.querySelector("#notificationMenuButton");
  const panel = container.querySelector("#notificationPanel");
  const list = container.querySelector("#notificationList");
  const badge = container.querySelector("#notificationUnreadBadge");
  const markAllButton = container.querySelector("[data-mark-all-read]");
  const deleteAllButton = container.querySelector("[data-delete-all]");
  const tabs = [...container.querySelectorAll("[data-notification-tab]")];

  let notifications = [];
  let unreadCount = 0;
  let totalCount = 0;
  let selectedCategory = "activity";
  let isLoading = false;
  let errorMessage = "";

  // === SECCIÓN 2: CLASIFICACIÓN, FECHAS Y RENDERIZADO ===
  function getCategory(notification) {
    if (notification.category === "system" || notification.category === "activity") {
      return notification.category;
    }
    return ["system", "report_resolved"].includes(notification.type) ? "system" : "activity";
  }

  function getCategoryUnreadCount(category) {
    return notifications.filter(
      (notification) => !notification.is_read && getCategory(notification) === category,
    ).length;
  }

  function updateUnreadBadge() {
    badge.hidden = unreadCount < 1;
    badge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
    button.setAttribute(
      "aria-label",
      unreadCount ? `Notificaciones, ${unreadCount} sin leer` : "Abrir notificaciones",
    );

    for (const tab of tabs) {
      const category = tab.dataset.notificationTab;
      const count = tab.querySelector("[data-unread-category]");
      const unread = getCategoryUnreadCount(category);
      count.hidden = unread < 1;
      count.textContent = String(unread);
    }

    markAllButton.disabled = unreadCount < 1;
    deleteAllButton.disabled = totalCount < 1;
  }

  function getNotificationHref(linkUrl) {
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

  function formatNotificationDate(value) {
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

  function renderNotifications() {
    updateUnreadBadge();
    tabs.forEach((tab) => {
      tab.setAttribute("aria-selected", String(tab.dataset.notificationTab === selectedCategory));
    });

    if (isLoading) {
      list.innerHTML = `<div class="notification-skeleton-list" aria-hidden="true">${Array.from({ length: 4 }, () => '<div class="notification-skeleton-row"><span></span><span><i></i><i></i></span></div>').join("")}</div>`;
      return;
    }

    if (errorMessage) {
      list.innerHTML = `<p class="notification-empty-state is-error" role="alert">${escapeHtml(errorMessage)}</p>`;
      return;
    }

    const visibleNotifications = notifications.filter(
      (notification) => getCategory(notification) === selectedCategory,
    );

    if (!visibleNotifications.length) {
      const emptyMessage =
        selectedCategory === "system"
          ? "Todavía no hay notificaciones del sistema."
          : "Todavía no hay actividad.";
      list.innerHTML = `<p class="notification-empty-state"><span class="icon icon--bell" aria-hidden="true"></span>${emptyMessage}</p>`;
      return;
    }

    list.innerHTML = visibleNotifications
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
                : `<button type="button" class="notification-mark-read" data-mark-notification-read aria-label="Marcar como leída" title="Marcar como leída"><span class="icon icon--check" aria-hidden="true"></span></button>`}
              <button type="button" class="notification-delete-one" data-delete-notification aria-label="Eliminar notificación" title="Eliminar notificación"><span class="icon icon--trash" aria-hidden="true"></span></button>
            </span>
            ${notification.is_read ? "" : '<span class="notification-unread-dot" aria-label="Sin leer"></span>'}
          </article>
        `;
      })
      .join("");
  }

  // === SECCIÓN 3: CARGA PERIÓDICA Y EVENTOS ===
  async function refreshNotifications() {
    if (isLoading) return;
    isLoading = true;
    errorMessage = "";
    renderNotifications();

    try {
      const [page, unread] = await Promise.all([
        fetchNotifications({ pageSize: 100 }),
        fetchUnreadNotificationCount(),
      ]);
      notifications = page.items || [];
      totalCount = page.total ?? notifications.length;
      unreadCount = unread.unread_count ?? notifications.filter((item) => !item.is_read).length;
    } catch (error) {
      errorMessage = getFriendlyErrorMessage(error);
    } finally {
      isLoading = false;
      renderNotifications();
    }
  }

  function setOpen(isOpen) {
    if (isOpen) {
      window.dispatchEvent(new CustomEvent("lectorkami:close-popovers", { detail: "notifications" }));
    }
    panel.hidden = !isOpen;
    button.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) refreshNotifications();
  }

  window.addEventListener("lectorkami:close-popovers", (event) => {
    if (event.detail !== "notifications" && !panel.hidden) setOpen(false);
  });

  button.addEventListener("click", () => setOpen(panel.hidden));
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      setOpen(false);
      button.focus();
    }
  });

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      selectedCategory = tab.dataset.notificationTab;
      renderNotifications();
    });
  });

  list.addEventListener("click", async (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const item = target?.closest(".notification-item[data-notification-id]");
    if (!item) return;

    const notification = notifications.find(
      (entry) => entry.id === Number(item.dataset.notificationId),
    );
    if (!notification) return;

    const markReadButton = target?.closest("[data-mark-notification-read]");
    const deleteButton = target?.closest("[data-delete-notification]");
    const notificationLink = target?.closest(".notification-item-main");
    const href = notificationLink instanceof HTMLAnchorElement ? notificationLink.href : "";

    if (markReadButton) {
      event.preventDefault();
      event.stopPropagation();
      if (notification.is_read || markReadButton.disabled) return;

      markReadButton.disabled = true;
      try {
        await markNotificationRead(notification.id);
        notifications = notifications.map((entry) =>
          entry.id === notification.id ? { ...entry, is_read: true } : entry,
        );
        unreadCount = Math.max(unreadCount - 1, 0);
        errorMessage = "";
      } catch (error) {
        errorMessage = getFriendlyErrorMessage(error);
      }
      renderNotifications();
      return;
    }

    if (deleteButton) event.preventDefault();
    if (href) event.preventDefault();

    if (deleteButton) {
      try {
        await deleteNotification(notification.id);
        notifications = notifications.filter((entry) => entry.id !== notification.id);
        totalCount = Math.max(totalCount - 1, 0);
        if (!notification.is_read) unreadCount = Math.max(unreadCount - 1, 0);
        errorMessage = "";
      } catch (error) {
        errorMessage = getFriendlyErrorMessage(error);
      }
      renderNotifications();
      return;
    }

    if (!href) return;

    if (!notification.is_read) {
      try {
        await markNotificationRead(notification.id);
        notifications = notifications.map((entry) =>
          entry.id === notification.id ? { ...entry, is_read: true } : entry,
        );
        unreadCount = Math.max(unreadCount - 1, 0);
        errorMessage = "";
      } catch (error) {
        errorMessage = getFriendlyErrorMessage(error);
      }
      renderNotifications();
    }

    if (href) window.location.assign(href);
  });

  markAllButton.addEventListener("click", async () => {
    markAllButton.disabled = true;
    try {
      const result = await markAllNotificationsRead();
      notifications = notifications.map((notification) => ({ ...notification, is_read: true }));
      unreadCount = result.unread_count ?? 0;
      errorMessage = "";
    } catch (error) {
      errorMessage = getFriendlyErrorMessage(error);
    }
    renderNotifications();
  });

  deleteAllButton.addEventListener("click", async () => {
    deleteAllButton.disabled = true;
    try {
      await deleteAllNotifications();
      notifications = [];
      totalCount = 0;
      unreadCount = 0;
      errorMessage = "";
    } catch (error) {
      errorMessage = getFriendlyErrorMessage(error);
    }
    renderNotifications();
  });

  fetchUnreadNotificationCount()
    .then((result) => {
      unreadCount = result.unread_count || 0;
      updateUnreadBadge();
    })
    .catch(() => {});

  window.setInterval(async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const result = await fetchUnreadNotificationCount();
      unreadCount = result.unread_count || 0;
      updateUnreadBadge();
      if (!panel.hidden) await refreshNotifications();
    } catch {
      // Mantiene el estado actual si la red falla temporalmente.
    }
  }, 60_000);
}
