// Bandeja de notificaciones: plantillas, estado, consultas periódicas y acciones.

import { appUrl, cloneTemplate } from "../core/helpers.js";

import {
  deleteAllNotifications,
  deleteNotification,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications.js";
import { getFriendlyErrorMessage } from "../core/helpers.js";
// Inicializa la bandeja de notificaciones.
export function initNotificationMenu(container) {
  const menuElement = createNotificationsMenu();
  if (!menuElement) return;
  container.insertBefore(menuElement, container.querySelector(".account-menu"));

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

  function getCategoryUnreadCount(category) {
    return notifications.filter(
      (notification) => !notification.is_read && getNotificationCategory(notification) === category,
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
      const count = tab.querySelector("[data-unread-category]");
      const unread = getCategoryUnreadCount(tab.dataset.notificationTab);
      count.hidden = unread < 1;
      count.textContent = String(unread);
    }

    markAllButton.disabled = unreadCount < 1;
    deleteAllButton.disabled = totalCount < 1;
  }

  function renderNotifications() {
    updateUnreadBadge();
    tabs.forEach((tab) => {
      tab.setAttribute("aria-selected", String(tab.dataset.notificationTab === selectedCategory));
    });
    list.replaceChildren(createNotificationsList({
      notifications,
      selectedCategory,
      isLoading,
      errorMessage,
    }));
  }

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

  async function markOneRead(notification) {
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
      await markOneRead(notification);
      return;
    }

    if (deleteButton) {
      event.preventDefault();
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
    event.preventDefault();
    if (!notification.is_read) await markOneRead(notification);
    window.location.assign(href);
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

// --- Plantillas y renderizado de notificaciones ---
export function getNotificationCategory(notification) {
  if (notification.category === "system" || notification.category === "activity") {
    return notification.category;
  }
  return ["system", "report_resolved"].includes(notification.type) ? "system" : "activity";
}

// Convierte el enlace de notificación en ruta local.
export function getNotificationHref(linkUrl) {
  if (!linkUrl) return "";
  try {
    const url = new URL(linkUrl, window.location.origin);
    if (url.origin !== window.location.origin) return "";

    const chapterLink = url.pathname.match(/^\/works\/([^/]+)\/chapters\/(\d+)\/?$/);
    if (chapterLink) {
      return appUrl(`pages/reader.html?chapter=${encodeURIComponent(chapterLink[2])}&work=${encodeURIComponent(chapterLink[1])}`);
    }
    const workLink = url.pathname.match(/^\/works\/([^/]+)\/?$/);
    if (workLink) return appUrl(`pages/work-detail.html?slug=${encodeURIComponent(workLink[1])}`);
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "";
  }
}

// Formatea la fecha de una notificación.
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

// Clona la plantilla del menú de notificaciones.
export function createNotificationsMenu() {
  return cloneTemplate("templateNotificationsMenu");
}

// Rellena una fila de notificación.
function createNotificationRow(notification) {
  const row = cloneTemplate("templateNotificationRow");
  row.dataset.notificationId = String(notification.id);
  row.classList.toggle("is-unread", !notification.is_read);

  const href = getNotificationHref(notification.link_url);
  const link = row.querySelector("[data-notification-link]");
  const staticContent = row.querySelector("[data-notification-static]");
  link.hidden = !href;
  staticContent.hidden = Boolean(href);
  if (href) link.href = href;

  for (const content of [link, staticContent]) {
    content.querySelector("[data-notification-title]").textContent = notification.title || "";
    const message = content.querySelector("[data-notification-message]");
    message.hidden = !notification.message;
    message.textContent = notification.message || "";
    const date = content.querySelector("[data-notification-date]");
    date.dateTime = notification.created_at || "";
    date.textContent = formatNotificationDate(notification.created_at);
    content.querySelector("[data-mark-chapter]").hidden = notification.type !== "new_chapter";
    content.querySelector("[data-mark-system]").hidden = notification.type !== "system";
    content.querySelector("[data-mark-mention]").hidden = notification.type !== "mention";
    content.querySelector("[data-mark-update]").hidden = ["new_chapter", "system", "mention"].includes(notification.type);
  }

  row.querySelector("[data-read-label]").hidden = !notification.is_read;
  row.querySelector("[data-mark-notification-read]").hidden = Boolean(notification.is_read);
  row.querySelector(".notification-unread-dot").hidden = Boolean(notification.is_read);
  return row;
}

// Genera la lista de notificaciones visibles.
export function createNotificationsList({ notifications, selectedCategory, isLoading, errorMessage }) {
  if (isLoading) return cloneTemplate("templateNotificationsLoading");

  if (errorMessage) {
    const message = document.createElement("p");
    message.className = "notification-empty-state is-error";
    message.setAttribute("role", "alert");
    message.textContent = errorMessage;
    return message;
  }

  const visible = notifications.filter(
    (notification) => getNotificationCategory(notification) === selectedCategory,
  );
  if (!visible.length) {
    const message = document.createElement("p");
    message.className = "notification-empty-state";
    const icon = document.createElement("span");
    icon.className = "icon icon--bell";
    icon.setAttribute("aria-hidden", "true");
    message.append(icon, selectedCategory === "system"
      ? "Todavía no hay notificaciones del sistema."
      : "Todavía no hay actividad.");
    return message;
  }

  const fragment = document.createDocumentFragment();
  for (const notification of visible) fragment.append(createNotificationRow(notification));
  return fragment;
}
