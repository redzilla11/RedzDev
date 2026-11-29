"use strict";
const $ = (selector) => document.querySelector(selector);
const catalog = $("#catalog");
const dialog = $("#program-dialog");
const details = $("#program-details");
const search = $("#search");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let programs = [];
let platform = "all";
let opener = null;
let closing = false;
let closeTimer;
const icons = {
  arrow:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M4 4h8v8"/></svg>',
  download:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M5 17v4h14v-4"/></svg>',
};
function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function safeURL(value) {
  if (typeof value !== "string" || !value) return null;
  try {
    const path = value.startsWith("/assets/") ? `.${value}` : value;
    const url = new URL(path, document.baseURI);
    return url.protocol === "https:" ||
      (url.origin === location.origin && url.protocol === "http:")
      ? url.href
      : null;
  } catch {
    return null;
  }
}
function image(src, alt, className) {
  const img = node("img", className);
  const url = safeURL(src);
  if (url) img.src = url;
  img.alt = alt;
  img.decoding = "async";
  return img;
}
function externalLink(url, className) {
  const a = node("a", className);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}
function renderCatalog() {
  const query = search.value.trim().toLocaleLowerCase("ru");
  const found = programs.filter(
    (p) =>
      (platform === "all" || p.platforms.includes(platform)) &&
      p.name.toLocaleLowerCase("ru").includes(query),
  );
  catalog.replaceChildren();
  found.forEach((p, index) => {
    const card = node("button", "card");
    card.type = "button";
    card.style.setProperty("--index", index);
    card.setAttribute("aria-haspopup", "dialog");
    card.setAttribute(
      "aria-label",
      `${p.name}, версия ${p.version}. Подробнее`,
    );
    const art = node(
      "div",
      `card-art ${p.artStyle === "snow" ? "snow" : p.artStyle === "speed" ? "speed" : ""}`,
    );
    art.append(image(p.logo, "", ""));
    const body = node("div", "card-body");
    const heading = node("div", "card-heading");
    heading.append(node("h2", "", p.name));
    const arrow = node("span", "card-arrow");
    arrow.innerHTML = icons.arrow;
    heading.append(arrow);
    const meta = node("div", "card-meta");
    const tags = node("div", "platforms");
    p.platforms.forEach((value) =>
      tags.append(node("span", "platform", value)),
    );
    meta.append(tags, node("span", "version", `v${p.version}`));
    body.append(heading, node("p", "card-description", p.summary), meta);
    card.append(art, body);
    card.addEventListener("click", () => openProgram(p, card));
    catalog.append(card);
  });
  $("#empty-state").hidden = found.length !== 0;
  $("#results-status").textContent = `Найдено программ: ${found.length}`;
}
function openProgram(p, trigger) {
  if (dialog.open || closing) return;
  opener = trigger;
  details.replaceChildren();
  const header = node("div", "modal-header");
  const title = node("div");
  const h2 = node("h2", "", p.name);
  h2.id = "modal-title";
  title.append(h2, node("p", "", `Версия ${p.version}`));
  header.append(
    image(p.logo, "", `modal-logo ${p.artStyle === "speed" ? "speed" : ""}`),
    title,
  );
  details.append(header, node("p", "modal-description", p.description));
  if (p.screenshots?.length) {
    const shots = node("div", "screenshots");
    shots.setAttribute("aria-label", "Скриншоты интерфейса");
    for (const shot of p.screenshots) {
      if (!safeURL(shot.src)) continue;
      const figure = node("figure");
      const img = image(shot.src, shot.alt, "");
      img.loading = "lazy";
      figure.append(img, node("figcaption", "", shot.alt));
      shots.append(figure);
    }
    details.append(shots);
  }
  const columns = node("div", "detail-columns");
  const features = node("section");
  features.append(node("h3", "section-title", "Возможности"));
  const list = node("ul", "feature-list");
  p.features.forEach((f) => list.append(node("li", "", f)));
  features.append(list);
  const systems = node("section");
  systems.append(node("h3", "section-title", "Операционные системы"));
  const os = node("div", "os-list");
  p.systems.forEach((s) => os.append(node("p", "", s)));
  systems.append(os);
  columns.append(features, systems);
  details.append(columns);
  const downloads = node("section", "download-section");
  downloads.append(node("h3", "section-title", "Скачать"));
  const downloadList = node("div", "downloads");
  for (const download of p.downloads || []) {
    const url = safeURL(download.url);
    if (!url) continue;
    const a = externalLink(url, "download");
    if (download.kind !== "web") {
      a.removeAttribute("target");
      a.setAttribute("download", "");
    }
    const label = node("span", "download-label", download.label);
    if (download.description)
      label.append(node("small", "", download.description));
    const right = node("span", "download-right");
    if (download.sizeBytes)
      right.append(
        node(
          "span",
          "",
          `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(download.sizeBytes / 1e6)} МБ`,
        ),
      );
    const symbol = node("span");
    symbol.innerHTML = download.kind === "web" ? icons.arrow : icons.download;
    right.append(symbol);
    a.append(label, right);
    downloadList.append(a);
  }
  downloads.append(downloadList);
  if (p.downloadNote)
    downloads.append(node("p", "download-note", p.downloadNote));
  if (!downloadList.children.length && !p.downloadNote)
    downloads.append(
      node("p", "download-note", "Файлы для скачивания пока не опубликованы."),
    );
  details.append(downloads);
  const links = node("div", "modal-links");
  for (const [label, value] of [
    ["Исходный код на GitHub", p.sourceUrl],
    ["GitHub Releases", p.releaseUrl],
    ["Контрольные суммы", p.checksumsUrl],
    ["Официальный сайт", p.websiteUrl],
  ]) {
    if (
      label === "Официальный сайт" &&
      p.downloads?.some((d) => d.kind === "web" && d.url === value)
    )
      continue;
    const url = safeURL(value);
    if (!url) continue;
    const a = externalLink(url, "");
    a.textContent = label;
    a.insertAdjacentHTML("beforeend", icons.arrow);
    links.append(a);
  }
  if (links.children.length) details.append(links);
  document.documentElement.style.overflow = "hidden";
  dialog.showModal();
  dialog.scrollTop = 0;
  $("#close-dialog").focus({ preventScroll: true });
}
function closeProgram() {
  if (!dialog.open || closing) return;
  closing = true;
  dialog.classList.add("closing");
  const finish = () => {
    clearTimeout(closeTimer);
    dialog.close();
    dialog.classList.remove("closing");
    document.documentElement.style.overflow = "";
    closing = false;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  };
  if (reduceMotion.matches) finish();
  else closeTimer = setTimeout(finish, 180);
}
dialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeProgram();
});
let pointerStartedOutside = false;
dialog.addEventListener("pointerdown", (event) => {
  pointerStartedOutside = event.target === dialog;
});
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog || !pointerStartedOutside) return;
  const rect = dialog.getBoundingClientRect();
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    closeProgram();
});
$("#close-dialog").addEventListener("click", closeProgram);
document.querySelectorAll("[data-filter]").forEach((button) =>
  button.addEventListener("click", () => {
    platform = button.dataset.filter;
    document
      .querySelectorAll("[data-filter]")
      .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    renderCatalog();
  }),
);
search.addEventListener("input", renderCatalog);
$("#reset-search").addEventListener("click", () => {
  search.value = "";
  platform = "all";
  document
    .querySelectorAll("[data-filter]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.filter === "all")),
    );
  renderCatalog();
  search.focus();
});
document.addEventListener("keydown", (event) => {
  if (
    event.key === "/" &&
    !dialog.open &&
    !event.ctrlKey &&
    !event.metaKey &&
    !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
  ) {
    event.preventDefault();
    search.focus();
  }
});
function updateThemeButton() {
  const light = document.documentElement.dataset.theme === "light";
  $("#theme-toggle").setAttribute(
    "aria-label",
    light ? "Включить тёмную тему" : "Включить светлую тему",
  );
  document.querySelector('meta[name="theme-color"]').content = light
    ? "#f7f7f5"
    : "#111214";
}
$("#theme-toggle").addEventListener("click", () => {
  const theme =
    document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("redzdev-theme", theme);
  } catch {}
  updateThemeButton();
});
updateThemeButton();
async function loadCatalog() {
  $("#load-error").hidden = true;
  $("#empty-state").hidden = true;
  catalog.setAttribute("aria-busy", "true");
  try {
    const response = await fetch("./programs.json");
    if (!response.ok) throw new Error(`Catalog HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.programs)) throw new Error("Invalid catalog");
    programs = data.programs;
    if (safeURL(data.githubUrl))
      document
        .querySelectorAll('[data-social="github"]')
        .forEach((a) => (a.href = data.githubUrl));
    $("#catalog-total").textContent = String(programs.length).padStart(2, "0");
    renderCatalog();
  } catch (error) {
    catalog.replaceChildren();
    $("#load-error").hidden = false;
    $("#results-status").textContent = "Ошибка загрузки каталога";
    console.error("Не удалось загрузить каталог:", error);
  } finally {
    catalog.setAttribute("aria-busy", "false");
  }
}
$("#retry").addEventListener("click", loadCatalog);
loadCatalog();
