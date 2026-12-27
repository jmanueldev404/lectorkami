// Controlador del menú de notificaciones: estado, consultas periódicas y acciones.

import {
  deleteAllNotifications,
  deleteNotification,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications-api.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";
import {
  buildNotificationListHtml,
  buildNotificationMenuHtml,
  getNotificationCategory,
} from "./notifications-view.js";

export function initNotificationMenu(container) {
  container.insertAdjacentHTML("afterbegin", buildNotificationMenuHtml());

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
    list.innerHTML = buildNotificationListHtml({
      notifications,
      selectedCategory,
      isLoading,
      errorMessage,
    });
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
