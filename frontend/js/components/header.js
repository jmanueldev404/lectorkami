import { fetchCurrentUser, logoutUser } from "../api/auth.api.js";
import {
  deleteAllNotifications,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications.api.js";
import {
  clearToken,
  getSessionUser,
  getToken,
  getRefreshToken,
  saveSessionUser,
} from "../storage/sessionToken.js";
import { escapeHtml, safeHttpUrl } from "../utils/dom.js";
import { getFriendlyErrorMessage } from "../utils/errors.js";

// Connects the search box and signed-in account menu in the top bar.
export function initHeader() {
  const actionsContainer = document.getElementById("headerAuthActions");
  const searchInput = document.getElementById("headerSearchInput");
  const token = getToken();

  if (searchInput && !searchInput.getAttribute("aria-label")) {
    searchInput.setAttribute("aria-label", "Buscar títulos");
  }

  if (actionsContainer && token) {
    initAccountMenu(actionsContainer);
    initNotificationMenu(actionsContainer);
  }

  window.addEventListener("lectorkami:auth-expired", () => {
    if (!actionsContainer) return;
    actionsContainer.innerHTML = `
      <a href="./login.html" class="btn-outline-accent">Iniciar sesión</a>
      <a href="./register.html" class="btn-solid-accent">Registrarse</a>
    `;
  });

  searchInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && searchInput.value.trim()) {
      const q = encodeURIComponent(searchInput.value.trim());
      window.location.href = `./works.html?q=${q}`;
    }
  });
}

function initAccountMenu(container) {
  container.innerHTML = `
    <div class="account-menu">
      <button
        type="button"
        id="accountMenuButton"
        class="account-menu-button"
        aria-label="Abrir menú de cuenta"
        aria-controls="accountMenuPanel"
        aria-expanded="false"
      >
        <span class="account-avatar" aria-hidden="true"></span>
      </button>
      <div id="accountMenuPanel" class="account-menu-panel" aria-label="Opciones de cuenta" hidden></div>
    </div>
  `;

  const menu = container.querySelector(".account-menu");
  const button = container.querySelector("#accountMenuButton");
  const panel = container.querySelector("#accountMenuPanel");
  const cachedUser = getSessionUser();

  renderAccountMenu(cachedUser, cachedUser ? "" : "Cargando los datos de tu cuenta...");

  function setOpen(isOpen) {
    panel.hidden = !isOpen;
    button.setAttribute("aria-expanded", String(isOpen));
  }

  button.addEventListener("click", () => {
    setOpen(panel.hidden);
  });

  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      setOpen(false);
      button.focus();
    }
  });

  container.addEventListener("click", async (event) => {
    const clickedElement =
      event.target instanceof Element ? event.target : null;
    if (clickedElement?.closest("#accountLogoutButton")) {
      try {
        const refreshToken = getRefreshToken();
        if (refreshToken) await logoutUser(refreshToken);
      } catch {
        // Clear the local session even if the API cannot revoke the token now.
      } finally {
        clearToken();
        window.location.href = "./index.html";
      }
    }
  });

  function renderAccountMenu(user, statusMessage = "") {
    const username = user?.username || "";
    const initial = (username || user?.email || "?")
      .trim()
      .charAt(0)
      .toLocaleUpperCase("es-CO");
    const safeAvatar = safeHttpUrl(user?.avatar_url);
    const avatar = safeAvatar
      ? `<img class="account-avatar-image" src="${escapeHtml(safeAvatar)}" alt="" />`
      : `<span class="account-avatar-initial">${escapeHtml(initial)}</span>`;

    button.setAttribute(
      "aria-label",
      username ? `Abrir menú de cuenta de ${username}` : "Abrir menú de cuenta",
    );
    button.querySelector(".account-avatar").innerHTML = avatar;
    panel.innerHTML = `
      ${
        user
          ? `<div class="account-menu-summary">
               <strong>${escapeHtml(username || "Mi cuenta")}</strong>
               <span>${escapeHtml(user.email || "")}</span>
             </div>
             <a class="account-menu-link" href="./profile.html">Mi perfil</a>`
          : `<p class="account-menu-status" role="status">${escapeHtml(statusMessage)}</p>
             <a class="account-menu-link" href="./login.html">Iniciar sesión</a>`
      }
      ${statusMessage && user ? `<p class="account-menu-status" role="status">${escapeHtml(statusMessage)}</p>` : ""}
      <button type="button" id="accountLogoutButton" class="account-menu-link account-menu-logout">Cerrar sesión</button>
    `;

    const image = button.querySelector(".account-avatar-image");
    image?.addEventListener("error", () => {
      button.querySelector(".account-avatar").innerHTML =
        `<span class="account-avatar-initial">${escapeHtml(initial)}</span>`;
    });
  }

  document.addEventListener("lectorkami:profile-updated", (event) => {
    const user = event.detail;
    if (!user?.username) return;

    saveSessionUser(user);
    renderAccountMenu(user);
  });

  async function loadAccountDetails() {
    try {
      const freshUser = await fetchCurrentUser();
      saveSessionUser(freshUser);
      renderAccountMenu(freshUser);
    } catch (error) {
      if (!getToken()) return;
      renderAccountMenu(
        cachedUser,
        cachedUser
          ? `No pudimos actualizar los datos de tu cuenta. ${getFriendlyErrorMessage(error)}`
          : getFriendlyErrorMessage(error),
      );
    }
  }

  loadAccountDetails();
}

function initNotificationMenu(container) {
  container.insertAdjacentHTML(
    "afterbegin",
    `
      <div class="notification-menu">
        <button
          type="button"
          id="notificationMenuButton"
          class="notification-menu-button"
          aria-label="Abrir notificaciones"
          aria-controls="notificationPanel"
          aria-expanded="false"
        >
          <span class="icon icon--bell" aria-hidden="true"></span>
          <span id="notificationUnreadBadge" class="notification-unread-badge" hidden></span>
        </button>
        <section id="notificationPanel" class="notification-panel" aria-label="Notificaciones" hidden>
          <header class="notification-panel-header">
            <div>
              <h2>Notificaciones</h2>
              <p>Actividad reciente de tu cuenta</p>
            </div>
            <div class="notification-panel-actions">
              <button type="button" data-mark-all-read>Marcar todo leído</button>
              <button type="button" class="is-destructive" data-delete-all>Borrar todo</button>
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
          <footer class="notification-panel-footer">Las notificaciones se guardan en tu cuenta.</footer>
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

  function getCategory(notification) {
    if (notification.category === "system" || notification.category === "activity") {
      return notification.category;
    }
    return ["system", "report_resolved"].includes(notification.type)
      ? "system"
      : "activity";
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
      if (workLink) return `./work.html?slug=${encodeURIComponent(workLink[1])}`;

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
      tab.setAttribute(
        "aria-selected",
        String(tab.dataset.notificationTab === selectedCategory),
      );
    });

    if (isLoading) {
      list.innerHTML = '<p class="notification-empty-state">Cargando notificaciones...</p>';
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
      const emptyMessage = selectedCategory === "system"
        ? "Todavía no hay notificaciones del sistema."
        : "Todavía no hay actividad.";
      list.innerHTML = `<p class="notification-empty-state"><span class="icon icon--bell" aria-hidden="true"></span>${emptyMessage}</p>`;
      return;
    }

    list.innerHTML = visibleNotifications
      .map((notification) => {
        const href = getNotificationHref(notification.link_url);
        const tagName = href ? "a" : "button";
        const destination = href ? `href="${escapeHtml(href)}"` : 'type="button"';
        const typeMark = notification.type === "new_chapter"
          ? "C"
          : notification.type === "system"
            ? "S"
            : notification.type === "mention"
              ? "@"
              : "•";
        const unreadClass = notification.is_read ? "" : " is-unread";

        return `
          <${tagName} class="notification-item${unreadClass}" ${destination} data-notification-id="${notification.id}">
            <span class="notification-item-mark" aria-hidden="true">${typeMark}</span>
            <span class="notification-item-copy">
              <strong>${escapeHtml(notification.title)}</strong>
              ${notification.message ? `<span>${escapeHtml(notification.message)}</span>` : ""}
              <time datetime="${escapeHtml(notification.created_at)}">${escapeHtml(formatNotificationDate(notification.created_at))}</time>
            </span>
            ${notification.is_read ? "" : '<span class="notification-unread-dot" aria-label="Sin leer"></span>'}
          </${tagName}>
        `;
      })
      .join("");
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

  function setOpen(isOpen) {
    panel.hidden = !isOpen;
    button.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) refreshNotifications();
  }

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
    const item = target?.closest("[data-notification-id]");
    if (!item) return;

    const notification = notifications.find(
      (entry) => entry.id === Number(item.dataset.notificationId),
    );
    if (!notification) return;
    const href = item instanceof HTMLAnchorElement ? item.href : "";
    if (href) event.preventDefault();

    if (!notification.is_read) {
      try {
        await markNotificationRead(notification.id);
        notification.is_read = true;
        unreadCount = Math.max(unreadCount - 1, 0);
        errorMessage = "";
        renderNotifications();
      } catch (error) {
        errorMessage = getFriendlyErrorMessage(error);
        renderNotifications();
      }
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
      // Keep the current panel state if the network is temporarily unavailable.
    }
  }, 60_000);
}
