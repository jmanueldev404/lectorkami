import { logoutUser } from "../frontend/js/servicios-api/api-autenticacion.js";
import { apiRequest } from "../frontend/js/servicios-api/cliente-http.js";
import {
  clearToken,
  getRefreshToken,
  getSessionUser,
  getToken,
  saveRefreshToken,
  saveSessionUser,
  saveToken,
} from "../frontend/js/almacenamiento/sesion-local.js";
import { escapeHtml, safeHttpUrl } from "../frontend/js/utilidades/ayuda-html-y-urls.js";
import { getFriendlyErrorMessage } from "../frontend/js/utilidades/mensajes-de-error.js";

const $ = (selector) => document.querySelector(selector);
const loginView = $("#loginView");
const workspaceView = $("#workspaceView");
const groupSelect = $("#groupSelect");
const worksList = $("#worksList");
const workPanel = $("#workPanel");
const notice = $("#notice");

let groups = [];
let works = [];
let activeWork = null;
let catalogResults = [];
let currentUser = null;
let scanRoles = [];
let chaptersPage = 1;
let chaptersTotalPages = 1;
let loadedChapters = [];

function flash(message, error = false) {
  notice.textContent = message;
  notice.classList.toggle("error", error);
  notice.hidden = false;
  if (!error) window.setTimeout(() => { notice.hidden = true; }, 5000);
}

async function signOut() {
  const refreshToken = getRefreshToken();
  try {
    if (refreshToken) await logoutUser(refreshToken);
  } catch {
    // Limpia la sesión local incluso si la API no está disponible.
  } finally {
    clearToken();
    currentUser = null;
    groups = [];
    works = [];
    activeWork = null;
    loginView.hidden = false;
    workspaceView.hidden = true;
    $("#logoutButton").hidden = true;
    $("#editGroupButton").hidden = true;
    $("#sessionName").textContent = "";
  }
}

window.addEventListener("lectorkami:auth-expired", () => {
  currentUser = null;
  loginView.hidden = false;
  workspaceView.hidden = true;
  $("#logoutButton").hidden = true;
  $("#editGroupButton").hidden = true;
  $("#sessionName").textContent = "";
});

function showWorkspace(user) {
  currentUser = user;
  loginView.hidden = true;
  workspaceView.hidden = false;
  $("#logoutButton").hidden = false;
  $("#sessionName").textContent = user?.username || "Sesión activa";
  $("#welcomeName").textContent = user?.username || "equipo";
  loadGroups();
}

function getSelectedGroup() {
  return groups.find((item) => item.id === Number(groupSelect.value)) || null;
}

function isGlobalStaff(user = currentUser) {
  return (user?.roles || []).some((role) => ["admin", "moderator"].includes(role));
}

function isGroupLeaderOrOwner(group, user = currentUser) {
  if (!group || !user) return false;
  return (
    group.owner_id === user.id ||
    Boolean(
      group.members?.some(
        (member) => member.user_id === user.id && member.scan_role?.name === "leader",
      ),
    )
  );
}

function canEditActiveWork(work, group = getSelectedGroup()) {
  if (!work || !currentUser) return false;
  if (isGlobalStaff(currentUser)) return true;
  if (work.created_by != null && work.created_by === currentUser.id) return true;
  const isUploader = (currentUser?.roles || []).includes("uploader");
  return isUploader && isGroupLeaderOrOwner(group, currentUser);
}

async function loadGroups() {
  try {
    groups = await apiRequest("/scans/mine");
    scanRoles = await apiRequest("/scans/roles");
    groupSelect.innerHTML = groups
      .map(
        (group) =>
          `<option value="${group.id}">${escapeHtml(group.name)}${group.is_active ? "" : " · Inactivo"}</option>`,
      )
      .join("");
    $("#railGroup").textContent = groups.length
      ? groups.map((group) => group.name).join(" · ")
      : "Sin equipos asignados";
    $("#noGroups").hidden = groups.length > 0;
    $("#studioContent").hidden = groups.length === 0;
    updateGroupAdminButton();
    if (groups.length) await loadWorks();
  } catch (error) {
    flash(getFriendlyErrorMessage(error), true);
  }
}

function updateGroupAdminButton() {
  const group = getSelectedGroup();
  $("#editGroupButton").hidden = !(group && (isGlobalStaff() || isGroupLeaderOrOwner(group)));
}

function renderGroupSettings() {
  const group = getSelectedGroup();
  if (!group) return;
  const area = $("#groupAdminArea");
  const canToggleActive = isGlobalStaff() || group.owner_id === currentUser?.id;
  area.classList.remove("hidden");
  area.innerHTML = `<div class="group-settings-head"><div><div class="eyebrow">CONFIGURACIÓN DEL EQUIPO</div><h3>${escapeHtml(group.name)}</h3></div><button id="closeGroupSettings" class="button button-secondary" type="button">Cerrar</button></div>
    <form id="groupSettingsForm" class="inline-form">
      <label>Nombre<input name="name" maxlength="100" required value="${escapeHtml(group.name)}" /></label>
      <label>Logo URL<input name="logo_url" maxlength="500" value="${escapeHtml(group.logo_url || "")}" /></label>
      <label>Portada URL<input name="banner_url" maxlength="500" value="${escapeHtml(group.banner_url || "")}" /></label>
      <label class="full">Descripción<textarea name="description">${escapeHtml(group.description || "")}</textarea></label>
      <label>Sitio web<input name="website_url" maxlength="500" value="${escapeHtml(group.website_url || "")}" /></label>
      <label>Discord<input name="discord_url" maxlength="500" value="${escapeHtml(group.discord_url || "")}" /></label>
      <label>Donaciones<input name="donation_url" maxlength="500" value="${escapeHtml(group.donation_url || "")}" /></label>
      ${canToggleActive ? `<label class="checkline"><input name="is_active" type="checkbox" ${group.is_active ? "checked" : ""} /> Equipo activo</label>` : ""}
      <div id="groupFeedback" class="form-feedback"></div><div class="form-toolbar"><button class="button button-small" type="submit">Guardar equipo</button></div>
    </form>
    <div class="divider"></div><div class="group-settings-head"><div><h3>Miembros</h3><span class="muted">Gestiona el rol de cada integrante del equipo.</span></div></div>
    <div class="member-list">${group.members.map((member) => `<div class="member-row"><span><strong>${escapeHtml(member.user?.username || `Usuario ${member.user_id}`)}</strong><small>${escapeHtml(member.scan_role?.display_name || "Miembro")} · ID ${member.user_id}</small></span>${member.user_id === group.owner_id ? '<span class="muted">Fundador</span>' : `<button class="button button-quiet" type="button" data-remove-member="${member.user_id}">Quitar</button>`}</div>`).join("") || '<span class="muted">No hay miembros registrados.</span>'}</div>
    <form id="addMemberForm" class="inline-form member-add-form"><label>ID de usuario<input name="user_id" type="number" min="1" required /></label><label>Rol del scan<select name="scan_role_id" required></select></label><div id="memberFeedback" class="form-feedback"></div><div class="form-toolbar"><button class="button button-small" type="submit">Añadir o actualizar miembro</button></div></form>`;

  $("#closeGroupSettings").addEventListener("click", () => area.classList.add("hidden"));
  const settingsForm = $("#groupSettingsForm");
  settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const payload = {
        name: form.elements.name.value.trim(),
        logo_url: form.elements.logo_url.value.trim() || null,
        banner_url: form.elements.banner_url.value.trim() || null,
        description: form.elements.description.value.trim() || null,
        website_url: form.elements.website_url.value.trim() || null,
        discord_url: form.elements.discord_url.value.trim() || null,
        donation_url: form.elements.donation_url.value.trim() || null,
      };
      if (canToggleActive && form.elements.is_active) {
        payload.is_active = form.elements.is_active.checked;
      }
      const updated = await apiRequest(`/scans/${group.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      groups = groups.map((item) => (item.id === updated.id ? updated : item));
      groupSelect.options[groupSelect.selectedIndex].textContent =
        updated.name + (updated.is_active ? "" : " · Inactivo");
      $("#railGroup").textContent = groups.map((item) => item.name).join(" · ");
      flash("Equipo actualizado.");
      renderGroupSettings();
    } catch (error) {
      $("#groupFeedback").textContent = getFriendlyErrorMessage(error);
    } finally {
      submit.disabled = false;
    }
  });

  $("#addMemberForm").elements.scan_role_id.innerHTML = scanRoles
    .map((role) => `<option value="${role.id}">${escapeHtml(role.display_name)}</option>`)
    .join("");
  $("#addMemberForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const updated = await apiRequest(`/scans/${group.id}/members`, {
        method: "PUT",
        body: JSON.stringify({
          user_id: Number(form.elements.user_id.value),
          scan_role_id: Number(form.elements.scan_role_id.value),
        }),
      });
      groups = groups.map((item) => (item.id === updated.id ? updated : item));
      flash("Miembro guardado.");
      renderGroupSettings();
    } catch (error) {
      $("#memberFeedback").textContent = getFriendlyErrorMessage(error);
    } finally {
      submit.disabled = false;
    }
  });

  area.querySelectorAll("[data-remove-member]").forEach((button) =>
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await apiRequest(`/scans/${group.id}/members/${button.dataset.removeMember}`, {
          method: "DELETE",
        });
        groups = await apiRequest("/scans/mine");
        updateGroupAdminButton();
        flash("Miembro retirado del equipo.");
        renderGroupSettings();
      } catch (error) {
        flash(getFriendlyErrorMessage(error), true);
        button.disabled = false;
      }
    }),
  );
}

function renderWorkListItem(work, selectedId = null) {
  const safeCover = safeHttpUrl(work.cover_url);
  return `
    <button class="work-item ${work.id === selectedId ? "active" : ""}" type="button" data-work-id="${work.id}">
      ${safeCover ? `<img class="work-cover" src="${escapeHtml(safeCover)}" alt="" />` : '<span class="work-cover work-cover-placeholder">◈</span>'}
      <span><strong>${escapeHtml(work.title)}</strong><small>${escapeHtml(work.work_type)} · ${escapeHtml(work.status)}</small></span>
    </button>`;
}

async function loadWorks() {
  const groupId = groupSelect.value;
  if (!groupId) return;
  try {
    works = await apiRequest(`/works/scan-group/${groupId}`);
    activeWork = null;
    $("#worksCount").textContent = `${works.length} ${works.length === 1 ? "obra" : "obras"}`;
    $("#worksEmpty").hidden = works.length > 0;
    worksList.innerHTML = works.map((work) => renderWorkListItem(work)).join("");
    workPanel.innerHTML =
      '<div class="select-prompt"><span class="prompt-icon">↖</span><h3>Selecciona una obra</h3><p>Desde aquí podrás revisar sus datos y administrar capítulos.</p></div>';
  } catch (error) {
    flash(getFriendlyErrorMessage(error), true);
  }
}

function showAssignWork() {
  const area = $("#assignWorkArea");
  area.classList.remove("hidden");
  area.innerHTML = `<form id="catalogSearchForm" class="catalog-search-form"><label for="catalogSearch">Busca una obra para vincular al equipo</label><div><input id="catalogSearch" name="q" placeholder="Título de la obra" required /><button class="button button-small" type="submit">Buscar catálogo</button><button id="closeCatalogSearch" class="button button-secondary" type="button">Cerrar</button></div><p id="catalogSearchMessage" class="form-feedback"></p><div id="catalogResults" class="catalog-results"></div></form>`;
  $("#closeCatalogSearch").addEventListener("click", () => area.classList.add("hidden"));
  $("#catalogSearchForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('[type="submit"]');
    const message = $("#catalogSearchMessage");
    button.disabled = true;
    message.textContent = "Buscando…";
    try {
      const params = new URLSearchParams({
        q: form.elements.q.value.trim(),
        page: "1",
        page_size: "30",
        sort: "title",
      });
      const result = await apiRequest(
        `${isGlobalStaff() ? "/works/manage" : "/works"}?${params}`,
      );
      catalogResults = result.items.filter(
        (work) => !works.some((assigned) => assigned.id === work.id),
      );
      $("#catalogResults").innerHTML = catalogResults.length
        ? catalogResults
            .map(
              (work) =>
                `<button type="button" class="catalog-result" data-catalog-work="${work.id}"><span><strong>${escapeHtml(work.title)}</strong><small>${escapeHtml(work.work_type)} · ${escapeHtml(work.status)}</small></span><span>Vincular →</span></button>`,
            )
            .join("")
        : '<span class="muted">No hay obras disponibles con ese título.</span>';
      message.textContent = catalogResults.length
        ? `${catalogResults.length} obras disponibles.`
        : "";
    } catch (error) {
      message.textContent = getFriendlyErrorMessage(error);
    } finally {
      button.disabled = false;
    }
  });
  $("#catalogResults").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-catalog-work]");
    if (!button) return;
    const selected = catalogResults.find(
      (item) => item.id === Number(button.dataset.catalogWork),
    );
    if (!selected) return;
    button.disabled = true;
    try {
      const work = await apiRequest(
        `/works/${isGlobalStaff() ? "manage/" : ""}${encodeURIComponent(selected.slug)}`,
      );
      area.classList.add("hidden");
      renderWork(work);
      flash("Crea el primer capítulo para vincular esta obra a tu equipo.");
      showNewChapter();
    } catch (error) {
      flash(getFriendlyErrorMessage(error), true);
      button.disabled = false;
    }
  });
}

function renderWork(work) {
  activeWork = work;
  const safeCover = safeHttpUrl(work.cover_url);
  const canEdit = canEditActiveWork(work);
  worksList.querySelectorAll(".work-item").forEach((button) =>
    button.classList.toggle("active", Number(button.dataset.workId) === work.id),
  );
  workPanel.innerHTML = `
    <div class="work-detail-head">
      ${safeCover ? `<img class="detail-cover" src="${escapeHtml(safeCover)}" alt="" />` : '<span class="detail-cover work-cover-placeholder">◈</span>'}
      <div><h3>${escapeHtml(work.title)}</h3><span class="muted">${escapeHtml(work.work_type)} · ${escapeHtml(work.status)}${work.release_year ? ` · ${work.release_year}` : ""}</span></div>
      <div class="detail-actions">${canEdit ? '<button class="button button-secondary" id="editWorkButton" type="button">Editar obra</button>' : ""}</div>
    </div>
    <div id="editWorkArea" class="detail-section hidden"></div>
    <div class="detail-section">
      <div class="detail-section-head"><h4>Capítulos del equipo</h4><button id="newChapterButton" class="button button-small" type="button">＋ Nuevo capítulo</button></div>
      <div id="chapterList" class="chapters"><span class="muted">Cargando capítulos…</span></div>
      <div id="chapterPager" class="chapter-pager" hidden><button id="loadMoreGroupChapters" class="button button-secondary" type="button">Cargar más capítulos</button></div>
      <div id="newChapterArea" class="detail-section hidden"></div>
    </div>`;
  $("#editWorkButton")?.addEventListener("click", showEditWork);
  $("#newChapterButton").addEventListener("click", showNewChapter);
  $("#loadMoreGroupChapters")?.addEventListener("click", () => loadChapters(work, false));
  loadChapters(work, true);
}

function renderChapterRows(chapters) {
  const list = $("#chapterList");
  if (!chapters.length) {
    list.innerHTML =
      '<span class="muted">Aún no hay capítulos de esta obra para el equipo.</span>';
    return;
  }
  list.innerHTML = chapters
    .map(
      (chapter) => `
      <div class="chapter-row">
        <strong>Capítulo ${escapeHtml(chapter.chapter_number)}${chapter.title ? ` — ${escapeHtml(chapter.title)}` : ""}</strong>
        <small>${chapter.page_count} páginas</small>
        <span class="status-tag ${chapter.is_published ? "" : "draft"}">${chapter.is_published ? "Publicado" : "Borrador"}</span>
        <label class="chapter-upload-label">Subir páginas<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple data-upload-chapter="${chapter.id}" /></label>
        ${!chapter.is_published ? `<button class="button button-small" type="button" data-publish-chapter="${chapter.id}" ${chapter.page_count ? "" : "disabled"}>Publicar</button>` : ""}
      </div>`,
    )
    .join("");
}

async function loadChapters(work, reset = true) {
  const groupId = groupSelect.value;
  if (reset) {
    chaptersPage = 1;
    loadedChapters = [];
  } else {
    chaptersPage += 1;
  }
  const pager = $("#chapterPager");
  const pagerButton = $("#loadMoreGroupChapters");
  if (pagerButton) pagerButton.disabled = true;

  try {
    const result = await apiRequest(
      `/chapters/scan-group/${groupId}?page=${chaptersPage}&page_size=100`,
    );
    chaptersTotalPages = result.total_pages || 1;
    const matching = result.items.filter((chapter) => chapter.work_id === work.id);
    loadedChapters = reset ? matching : [...loadedChapters, ...matching];
    renderChapterRows(loadedChapters);
    if (pager) pager.hidden = chaptersPage >= chaptersTotalPages;
  } catch (error) {
    $("#chapterList").innerHTML = `<span class="muted">${escapeHtml(getFriendlyErrorMessage(error))}</span>`;
    if (pager) pager.hidden = true;
  } finally {
    if (pagerButton) pagerButton.disabled = false;
  }
}

function showEditWork() {
  const area = $("#editWorkArea");
  const safeCover = safeHttpUrl(activeWork.cover_url);
  const safeBanner = safeHttpUrl(activeWork.banner_url);
  area.classList.remove("hidden");
  area.innerHTML = `<form id="workForm" class="inline-form">
    <label class="full">Título<input name="title" maxlength="255" value="${escapeHtml(activeWork.title)}" required /></label>
    <label>Estado<select name="status"><option value="ongoing">En publicación</option><option value="completed">Finalizada</option><option value="hiatus">En pausa</option><option value="cancelled">Cancelada</option></select></label>
    <label>Tipo<select name="work_type"><option value="manga">Manga</option><option value="manhwa">Manhwa</option><option value="manhua">Manhua</option><option value="webtoon">Webtoon</option><option value="novel">Novela</option></select></label>
    <label class="asset-field">Portada (cover)${safeCover ? `<img class="asset-preview cover-preview" src="${escapeHtml(safeCover)}" alt="Portada actual" />` : '<span class="asset-empty">Sin portada</span>'}<input name="cover_file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" /></label>
    <label class="asset-field">Banner${safeBanner ? `<img class="asset-preview banner-preview" src="${escapeHtml(safeBanner)}" alt="Banner actual" />` : '<span class="asset-empty">Sin banner</span>'}<input name="banner_file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" /></label>
    <label class="full">Sinopsis<textarea name="synopsis">${escapeHtml(activeWork.synopsis || "")}</textarea></label>
    <div class="form-feedback" id="workFeedback">Las imágenes deben ser JPG, PNG, WEBP o AVIF (máximo 10 MB).</div><div class="form-toolbar"><button class="button button-secondary" type="button" id="cancelWorkEdit">Cancelar</button><button class="button button-small" type="submit">Guardar cambios</button></div>
  </form>`;
  const form = $("#workForm");
  form.elements.status.value = activeWork.status;
  form.elements.work_type.value = activeWork.work_type;
  $("#cancelWorkEdit").addEventListener("click", () => area.classList.add("hidden"));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      let result = await apiRequest(`/works/${activeWork.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: form.elements.title.value.trim(),
          status: form.elements.status.value,
          work_type: form.elements.work_type.value,
          synopsis: form.elements.synopsis.value.trim() || null,
        }),
      });
      for (const [kind, inputName] of [
        ["cover", "cover_file"],
        ["banner", "banner_file"],
      ]) {
        const file = form.elements[inputName].files[0];
        if (!file) continue;
        $("#workFeedback").textContent = `Subiendo ${kind === "cover" ? "la portada" : "el banner"}…`;
        const body = new FormData();
        body.append("file", file);
        result = await apiRequest(`/works/${activeWork.id}/assets?kind=${kind}`, {
          method: "POST",
          body,
        });
      }
      activeWork = { ...activeWork, ...result };
      works = works.map((item) => (item.id === result.id ? result : item));
      flash("Obra e imágenes actualizadas.");
      renderWork(activeWork);
      await loadWorksKeepSelection(result.id);
    } catch (error) {
      $("#workFeedback").textContent = getFriendlyErrorMessage(error);
      submit.disabled = false;
    }
  });
}

async function loadWorksKeepSelection(id) {
  try {
    works = await apiRequest(`/works/scan-group/${groupSelect.value}`);
    worksList.innerHTML = works.map((work) => renderWorkListItem(work, id)).join("");
    $("#worksCount").textContent = `${works.length} ${works.length === 1 ? "obra" : "obras"}`;
  } catch (error) {
    flash(getFriendlyErrorMessage(error), true);
  }
}

function showNewChapter() {
  const area = $("#newChapterArea");
  area.classList.remove("hidden");
  area.innerHTML = `<form id="chapterForm" class="inline-form">
    <label>Número<input name="chapter_number" type="number" step="0.01" min="0.01" required placeholder="1" /></label>
    <label>Volumen (opcional)<input name="volume_number" type="number" min="1" /></label>
    <label class="full">Título (opcional)<input name="title" maxlength="255" /></label>
    <label class="full">Páginas del capítulo<input name="pages" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple /></label>
    <label class="full checkline"><input name="publish" type="checkbox" /> Publicar al terminar</label>
    <div class="form-feedback" id="chapterFeedback">Se guardará como borrador hasta que se suban las páginas.</div><div class="form-toolbar"><button class="button button-secondary" type="button" id="cancelChapter">Cancelar</button><button class="button button-small" type="submit">Crear capítulo</button></div>
  </form>`;
  const form = $("#chapterForm");
  $("#cancelChapter").addEventListener("click", () => area.classList.add("hidden"));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    const feedback = $("#chapterFeedback");
    const files = [...form.elements.pages.files];
    submit.disabled = true;
    feedback.textContent = "Creando capítulo…";
    try {
      const chapter = await apiRequest("/chapters", {
        method: "POST",
        body: JSON.stringify({
          work_id: activeWork.id,
          scan_group_id: Number(groupSelect.value),
          chapter_number: Number(form.elements.chapter_number.value),
          volume_number: form.elements.volume_number.value
            ? Number(form.elements.volume_number.value)
            : null,
          title: form.elements.title.value.trim() || null,
          is_published: false,
        }),
      });
      if (files.length) {
        feedback.textContent = `Subiendo ${files.length} páginas…`;
        const data = new FormData();
        files.forEach((file) => data.append("files", file));
        await apiRequest(`/chapters/${chapter.id}/pages`, { method: "POST", body: data });
      }
      if (form.elements.publish.checked && files.length) {
        await apiRequest(`/chapters/${chapter.id}`, {
          method: "PATCH",
          body: JSON.stringify({ is_published: true }),
        });
      }
      area.classList.add("hidden");
      flash(
        files.length
          ? "Capítulo creado y páginas cargadas."
          : "Borrador creado. Puedes subir sus páginas desde la fila del capítulo.",
      );
      const linkedWorkId = activeWork.id;
      await loadWorks();
      const linkedWork = works.find((work) => work.id === linkedWorkId);
      if (linkedWork) renderWork(linkedWork);
    } catch (error) {
      feedback.textContent = getFriendlyErrorMessage(error);
      submit.disabled = false;
    }
  });
}

$("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button[type=submit]");
  const message = $("#loginMessage");
  button.disabled = true;
  message.textContent = "";
  try {
    const data = new FormData(event.currentTarget);
    const result = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        login: data.get("login").trim(),
        password: data.get("password"),
      }),
    });
    saveToken(result.tokens.access_token);
    saveRefreshToken(result.tokens.refresh_token);
    saveSessionUser(result.user);
    showWorkspace(result.user);
  } catch (error) {
    message.textContent = getFriendlyErrorMessage(error);
    button.disabled = false;
  }
});

$("#logoutButton").addEventListener("click", signOut);
groupSelect.addEventListener("change", () => {
  updateGroupAdminButton();
  $("#groupAdminArea").classList.add("hidden");
  loadWorks();
});
$("#editGroupButton").addEventListener("click", renderGroupSettings);
$("#assignWorkButton").addEventListener("click", showAssignWork);
worksList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-work-id]");
  if (!button) return;
  const work = works.find((item) => item.id === Number(button.dataset.workId));
  if (work) renderWork(work);
});
workPanel.addEventListener("change", async (event) => {
  const input = event.target.closest("[data-upload-chapter]");
  if (!input || !input.files.length) return;
  const files = [...input.files];
  input.disabled = true;
  try {
    const data = new FormData();
    files.forEach((file) => data.append("files", file));
    await apiRequest(`/chapters/${input.dataset.uploadChapter}/pages`, {
      method: "POST",
      body: data,
    });
    flash(`${files.length} páginas cargadas.`);
    await loadChapters(activeWork, true);
  } catch (error) {
    flash(getFriendlyErrorMessage(error), true);
  } finally {
    input.value = "";
    input.disabled = false;
  }
});
workPanel.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-publish-chapter]");
  if (!button) return;
  button.disabled = true;
  try {
    await apiRequest(`/chapters/${button.dataset.publishChapter}`, {
      method: "PATCH",
      body: JSON.stringify({ is_published: true }),
    });
    flash("Capítulo publicado.");
    await loadChapters(activeWork, true);
  } catch (error) {
    flash(getFriendlyErrorMessage(error), true);
    button.disabled = false;
  }
});

if (getToken()) {
  const cachedUser = getSessionUser();
  showWorkspace(cachedUser);
  apiRequest("/auth/me")
    .then((freshUser) => {
      currentUser = freshUser;
      saveSessionUser(freshUser);
      $("#sessionName").textContent = freshUser.username;
      $("#welcomeName").textContent = freshUser.username;
      updateGroupAdminButton();
      if (activeWork) renderWork(activeWork);
    })
    .catch(() => {
      if (!getToken()) signOut();
    });
}
