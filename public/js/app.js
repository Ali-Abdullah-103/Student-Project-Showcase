/* Student Project Showcase – vanilla JavaScript (no frameworks).
   Assignment 2: projects now live in a PHP/SQLite database and are loaded and changed
   through a JSON API with fetch() + async/await. Only the shortlist (a non-sensitive
   preference) stays in localStorage. */
"use strict";

// ---------- Constants & state ----------
const MAX_TEAM = 4;
const MIN_TEAM = 1;
const MAX_TAGS = 6;
const STORAGE_KEYS = { saved: "sps-saved" };
const API = "api/projects.php";
const CSRF = document.querySelector('meta[name="csrf-token"]').content;
let CATEGORIES = [];
let SEMESTERS = [];
const FIELD_IDS = { title: "pTitle", category: "pCategory", semester: "pSemester", course: "pCourse", summary: "pSummary",
  tags: "pTags", members: "pMembers", email: "pEmail", repo: "pRepo", demo: "pDemo" };

const state = {
  projects: [],
  filters: { q: "", category: "all", semester: "all", sort: "newest", featured: false, tag: null },
  saved: new Set(),
  editingId: null
};

// ---------- Small helpers ----------
const $ = (sel) => document.querySelector(sel);

function storageGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback; // storage blocked or corrupt – fall back to in-memory only
  }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
}

/** Featured rule: needs BOTH a GitHub repo and a live demo link. */
function isFeatured(p) {
  return Boolean(p.repo) && Boolean(p.demo);
}

function splitList(value) {
  return value.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
}

function normalise(str) {
  return str.trim().toLowerCase().replace(/\s+/g, " ");
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v; // textContent = safe output, no HTML injection
    else if (k.startsWith("data-")) node.setAttribute(k, v);
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  children.flat().forEach((c) => c != null && node.append(c));
  return node;
}

function formatDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// ---------- API helper ----------
class ApiError extends Error {
  constructor(message, status, errors) { super(message); this.status = status; this.errors = errors || {}; }
}

async function apiFetch(url, options = {}) {
  const headers = { Accept: "application/json", "X-CSRF-Token": CSRF, ...(options.body ? { "Content-Type": "application/json" } : {}) };
  let res;
  try {
    res = await fetch(url, { credentials: "same-origin", ...options, headers });
  } catch (err) {
    throw new ApiError("Network error – could not reach the server.", 0);
  }
  let body;
  try { body = await res.json(); } catch (err) { throw new ApiError("The server sent an unreadable response.", res.status); }
  if (!res.ok || !body.ok) throw new ApiError(body.message || "Request failed.", res.status, body.errors);
  return body;
}

function setLoadState(mode, message = "") {
  $("#loadingState").hidden = mode !== "loading";
  $("#errorState").hidden = mode !== "error";
  if (mode === "error") $("#errorMessage").textContent = message;
  $("#projectGrid").hidden = mode !== "ready";
  $("#resultCount").hidden = mode !== "ready";
  if (mode !== "ready") $("#emptyState").hidden = true;
}

async function loadProjects() {
  setLoadState("loading");
  try {
    const body = await apiFetch(API);
    CATEGORIES = body.meta.categories;
    SEMESTERS = body.meta.semesters;
    state.projects = body.data;
    if ($("#categoryFilter").options.length <= 1) {
      fillSelect($("#categoryFilter"), CATEGORIES);
      fillSelect($("#semesterFilter"), SEMESTERS);
      fillSelect($("#pCategory"), CATEGORIES);
      fillSelect($("#pSemester"), SEMESTERS);
    }
    setLoadState("ready");
    renderAll();
  } catch (err) {
    setLoadState("error", err.message);
  }
}

// ---------- Init ----------
function init() {
  state.saved = new Set(storageGet(STORAGE_KEYS.saved, []));
  bindNav();
  bindFilters();
  bindForm();
  bindDialog();
  $("#retryLoad").addEventListener("click", loadProjects);
  $("#cancelEdit").addEventListener("click", () => $("#submitForm").reset());
  loadProjects();
}

function fillSelect(select, values) {
  values.forEach((v) => select.append(el("option", { value: v, text: v })));
}

function renderAll() {
  renderTagCloud();
  renderProjects();
  renderStats();
  renderShortlist();
  renderHero();
}

// ---------- Navigation ----------
function bindNav() {
  const toggle = $("#navToggle");
  const nav = $("#siteNav");
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    nav.classList.toggle("open", !open);
  });
  nav.addEventListener("click", (e) => {
    if (e.target.closest("a")) {
      toggle.setAttribute("aria-expanded", "false");
      nav.classList.remove("open");
    }
  });
}

// ---------- Filtering ----------
function bindFilters() {
  const form = $("#filterForm");
  form.addEventListener("submit", (e) => e.preventDefault());

  $("#searchInput").addEventListener("input", (e) => {
    state.filters.q = e.target.value;
    renderProjects();
  });
  $("#categoryFilter").addEventListener("change", (e) => {
    state.filters.category = e.target.value;
    renderProjects();
  });
  $("#semesterFilter").addEventListener("change", (e) => {
    state.filters.semester = e.target.value;
    renderProjects();
  });
  $("#sortSelect").addEventListener("change", (e) => {
    state.filters.sort = e.target.value;
    renderProjects();
  });
  $("#featuredOnly").addEventListener("change", (e) => {
    state.filters.featured = e.target.checked;
    renderProjects();
  });

  form.addEventListener("reset", () => {
    // let the browser reset the controls first, then reset state
    setTimeout(resetFilters, 0);
  });
  $("#emptyReset").addEventListener("click", () => form.reset());

  // Event delegation for all buttons on project cards
  $("#projectGrid").addEventListener("click", handleCardClick);
  $("#tagCloud").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-tag]");
    if (!btn) return;
    const tag = btn.dataset.tag;
    state.filters.tag = state.filters.tag === tag ? null : tag;
    renderTagCloud();
    renderProjects();
  });
}

function resetFilters() {
  state.filters = { q: "", category: "all", semester: "all", sort: "newest", featured: false, tag: null };
  renderTagCloud();
  renderProjects();
}

function getFilteredProjects() {
  const { q, category, semester, sort, featured, tag } = state.filters;
  const query = normalise(q);

  let list = state.projects.filter((p) => {
    if (category !== "all" && p.category !== category) return false;
    if (semester !== "all" && p.semester !== semester) return false;
    if (featured && !isFeatured(p)) return false;
    if (tag && !p.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return false;
    if (query) {
      const haystack = [p.title, p.summary, p.course, ...p.tags, ...p.members].join(" ").toLowerCase();
      // every word in the query must appear somewhere
      return query.split(" ").every((word) => haystack.includes(word));
    }
    return true;
  });

  const sorters = {
    newest: (a, b) => b.added.localeCompare(a.added),
    likes: (a, b) => b.likes - a.likes,
    title: (a, b) => a.title.localeCompare(b.title)
  };
  return list.sort(sorters[sort] || sorters.newest);
}

// ---------- Rendering: cards ----------
function renderProjects() {
  const grid = $("#projectGrid");
  const list = getFilteredProjects();
  grid.replaceChildren(...list.map(projectCard));

  const total = state.projects.length;
  $("#resultCount").textContent =
    list.length === total ? `Showing all ${total} projects` : `Showing ${list.length} of ${total} projects`;
  $("#emptyState").hidden = list.length > 0;
}

function projectCard(p) {
  const saved = state.saved.has(p.id);
  const featured = isFeatured(p);

  return el("li", { class: "project-card" + (featured ? " is-featured" : "") },
    el("article", {},
      el("div", { class: "card-top" },
        el("span", { class: "chip chip-cat", text: p.category }),
        featured ? el("span", { class: "chip chip-featured", text: "★ Featured" }) : null,
        p.mine ? el("span", { class: "chip chip-mine", text: "Yours" }) : null
      ),
      el("h3", { class: "card-title" },
        el("button", { type: "button", class: "link-btn", "data-action": "open", "data-id": p.id, text: p.title })
      ),
      el("p", { class: "card-meta", text: `${p.course} · ${p.semester} · ${p.members.length} member${p.members.length > 1 ? "s" : ""}` }),
      el("p", { class: "card-summary", text: p.summary }),
      el("ul", { class: "tag-list", "aria-label": "Technologies" },
        p.tags.map((t) => el("li", { class: "tag", text: t }))
      ),
      el("div", { class: "card-actions" },
        el("button", {
          type: "button", class: "btn btn-small btn-ghost", "data-action": "like", "data-id": p.id,
          "aria-label": `Like ${p.title}, ${p.likes} likes`
        }, "♥ ", el("span", { text: String(p.likes) })),
        el("button", {
          type: "button", class: "btn btn-small " + (saved ? "btn-primary" : "btn-ghost"),
          "data-action": "save", "data-id": p.id, "aria-pressed": String(saved),
          text: saved ? "★ Saved" : "☆ Save"
        }),
        el("button", { type: "button", class: "btn btn-small btn-ghost", "data-action": "open", "data-id": p.id, text: "Details" }),
        p.mine ? el("button", { type: "button", class: "btn btn-small btn-ghost", "data-action": "edit", "data-id": p.id, text: "Edit", "aria-label": `Edit ${p.title}` }) : null,
        p.mine ? el("button", { type: "button", class: "btn btn-small btn-danger", "data-action": "delete", "data-id": p.id, text: "Delete", "aria-label": `Delete ${p.title}` }) : null
      )
    )
  );
}

async function handleCardClick(e) {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = Number(btn.dataset.id);
  const project = state.projects.find((p) => p.id === id);
  if (!project) return;

  switch (btn.dataset.action) {
    case "like":
      await likeProject(project, btn);
      break;
    case "save":
      toggleSaved(id);
      break;
    case "open":
      openDetail(project);
      break;
    case "edit":
      startEdit(project);
      break;
    case "delete":
      await deleteProject(project, btn);
      break;
  }
}

async function likeProject(project, btn) {
  btn.disabled = true;
  try {
    const body = await apiFetch(`${API}?id=${project.id}&action=like`, { method: "POST" });
    project.likes = body.data.likes;
    renderProjects();
    renderStats();
  } catch (err) {
    announce(`Could not like "${project.title}": ${err.message}`, true);
    btn.disabled = false;
  }
}

async function deleteProject(project, btn) {
  if (!window.confirm(`Delete "${project.title}"? This cannot be undone.`)) return;
  btn.disabled = true;
  try {
    await apiFetch(`${API}?id=${project.id}`, { method: "DELETE" });
    state.projects = state.projects.filter((p) => p.id !== project.id);
    state.saved.delete(project.id);
    storageSet(STORAGE_KEYS.saved, [...state.saved]);
    if (state.editingId === project.id) $("#submitForm").reset();
    renderAll();
    announce(`"${project.title}" was deleted.`);
  } catch (err) {
    announce(`Could not delete: ${err.message}`, true);
    btn.disabled = false;
  }
}

/** Show a message in the form status area (also used for card-level errors). */
function announce(message, isError = false) {
  const status = $("#formStatus");
  status.textContent = message;
  status.className = "form-status " + (isError ? "error-status" : "ok-status");
}

function startEdit(p) {
  state.editingId = p.id;
  const f = $("#submitForm");
  f.reset();
  setTimeout(() => {
    state.editingId = p.id;               // reset handler clears edit mode, so set it again afterwards
    $("#pTitle").value = p.title;
    $("#pCategory").value = p.category;
    $("#pSemester").value = p.semester;
    $("#pCourse").value = p.course;
    $("#pSummary").value = p.summary;
    $("#pTags").value = p.tags.join(", ");
    $("#pMembers").value = p.members.join(", ");
    $("#pEmail").value = p.email;
    $("#pRepo").value = p.repo;
    $("#pDemo").value = p.demo;
    $("#summaryCounter").textContent = p.summary.length;
    updateFeaturedPreview();
    $("#submitBtn").textContent = "Save changes";
    $("#cancelEdit").hidden = false;
    $("#editBanner").hidden = false;
    $("#submitTitle").textContent = "Edit project";
    $("#pTitle").focus();
    $("#submit").scrollIntoView({ behavior: "smooth" });
  }, 0);
}

function exitEditMode() {
  state.editingId = null;
  $("#submitBtn").textContent = "Add project";
  $("#cancelEdit").hidden = true;
  $("#editBanner").hidden = true;
  $("#submitTitle").textContent = "Submit a project";
}

function toggleSaved(id) {
  if (state.saved.has(id)) state.saved.delete(id);
  else state.saved.add(id);
  storageSet(STORAGE_KEYS.saved, [...state.saved]);
  renderProjects();
  renderShortlist();
}

// ---------- Tag cloud ----------
function tagCounts() {
  const counts = {};
  state.projects.forEach((p) => p.tags.forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
  return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function renderTagCloud() {
  const cloud = $("#tagCloud");
  const top = tagCounts().slice(0, 12);
  cloud.replaceChildren(
    el("span", { class: "tag-cloud-label", text: "Quick tags:" }),
    ...top.map(([tag, n]) =>
      el("button", {
        type: "button", class: "tag-btn" + (state.filters.tag === tag ? " active" : ""),
        "data-tag": tag, "aria-pressed": String(state.filters.tag === tag),
        text: `${tag} (${n})`
      })
    )
  );
}

// ---------- Detail dialog ----------
function bindDialog() {
  const dlg = $("#detailDialog");
  $("#dlgClose").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // click backdrop
}

function linkOrNote(url, label) {
  return url
    ? el("a", { href: url, target: "_blank", rel: "noopener noreferrer", text: label })
    : el("span", { class: "muted", text: `No ${label.toLowerCase()} provided` });
}

function openDetail(p) {
  $("#dlgTitle").textContent = p.title;
  $("#dlgBody").replaceChildren(
    el("p", { class: "card-meta", text: `${p.category} · ${p.course} · ${p.semester} · added ${formatDate(p.added)}` }),
    el("p", { text: p.summary }),
    el("h3", { text: "Team" }),
    el("ul", { class: "member-list" }, p.members.map((m) => el("li", { text: m }))),
    el("h3", { text: "Technologies" }),
    el("ul", { class: "tag-list" }, p.tags.map((t) => el("li", { class: "tag", text: t }))),
    el("h3", { text: "Links" }),
    el("p", { class: "dlg-links" }, linkOrNote(p.repo, "Repository"), " ", linkOrNote(p.demo, "Live demo")),
    el("p", { class: "muted" }, "Contact: ", el("a", { href: `mailto:${p.email}`, text: p.email })),
    el("p", { class: isFeatured(p) ? "status ok" : "status", text: isFeatured(p)
      ? "★ Featured – has a repository and a live demo."
      : "Not featured – needs both a repository and a live demo link." })
  );
  $("#detailDialog").showModal();
}

// ---------- Stats ----------
function renderBars(listEl, entries) {
  const max = Math.max(1, ...entries.map(([, n]) => n));
  listEl.replaceChildren(...entries.map(([label, n]) =>
    el("li", {},
      el("span", { class: "bar-label", text: label }),
      el("span", { class: "bar-track", "aria-hidden": "true" },
        el("span", { class: "bar-fill", style: `width:${(n / max) * 100}%` })
      ),
      el("span", { class: "bar-value", text: String(n) })
    )
  ));
}

function renderStats() {
  const byCat = CATEGORIES.map((c) => [c, state.projects.filter((p) => p.category === c).length]);
  renderBars($("#categoryBars"), byCat);
  renderBars($("#tagBars"), tagCounts().slice(0, 6));

  const total = state.projects.length;
  const featuredCount = state.projects.filter(isFeatured).length;
  const avgTeam = total ? state.projects.reduce((s, p) => s + p.members.length, 0) / total : 0;
  const top = [...state.projects].sort((a, b) => b.likes - a.likes)[0];

  const rows = [
    ["Featured projects", `${featuredCount} of ${total}`],
    ["Average team size", avgTeam.toFixed(1)],
    ["Most liked", top ? `${top.title} (${top.likes})` : "—"],
    ["Total likes", String(state.projects.reduce((s, p) => s + p.likes, 0))]
  ];
  $("#highlights").replaceChildren(...rows.flatMap(([k, v]) => [el("dt", { text: k }), el("dd", { text: v })]));
}

function renderHero() {
  const students = new Set();
  state.projects.forEach((p) => p.members.forEach((m) => students.add(normalise(m))));
  $("#heroProjects").textContent = state.projects.length;
  $("#heroStudents").textContent = students.size;
  $("#heroCourses").textContent = new Set(state.projects.map((p) => p.course.toUpperCase())).size;
}

// ---------- Shortlist ----------
function renderShortlist() {
  const list = $("#shortlistList");
  const items = state.projects.filter((p) => state.saved.has(p.id));
  list.replaceChildren(...items.map((p) =>
    el("li", {},
      el("button", { type: "button", class: "link-btn", text: p.title, onclick: () => openDetail(p) }),
      el("span", { class: "muted", text: ` – ${p.category}, ${p.semester}` }),
      el("button", { type: "button", class: "btn btn-small btn-ghost", text: "Remove",
        "aria-label": `Remove ${p.title} from shortlist`, onclick: () => toggleSaved(p.id) })
    )
  ));
  $("#shortlistEmpty").hidden = items.length > 0;
  $("#shortlistCount").textContent = items.length;
}

// ---------- Submit form ----------
function bindForm() {
  const form = $("#submitForm");
  const summary = $("#pSummary");

  summary.addEventListener("input", () => {
    $("#summaryCounter").textContent = summary.value.length;
  });

  // live "Featured" preview as the user types links
  ["#pRepo", "#pDemo"].forEach((sel) =>
    $(sel).addEventListener("input", updateFeaturedPreview)
  );

  // validate a field when the user leaves it
  form.querySelectorAll("input, select, textarea").forEach((field) => {
    field.addEventListener("blur", () => validateField(field));
  });

  // duplicate-title rule depends on the semester, so re-check the title when it changes
  $("#pSemester").addEventListener("change", () => {
    if ($("#pTitle").value.trim()) validateField($("#pTitle"));
  });

  form.addEventListener("submit", handleSubmit);
  form.addEventListener("reset", () => {
    exitEditMode();
    setTimeout(() => {
      form.querySelectorAll(".error").forEach((e) => { e.textContent = ""; });
      form.querySelectorAll("[aria-invalid]").forEach((f) => f.removeAttribute("aria-invalid"));
      $("#summaryCounter").textContent = "0";
      $("#formStatus").textContent = "";
      $("#formStatus").className = "form-status";
      updateFeaturedPreview();
    }, 0);
  });
}

function updateFeaturedPreview() {
  const repo = $("#pRepo").value.trim();
  const demo = $("#pDemo").value.trim();
  const preview = $("#featuredPreview");
  if (repo && demo) {
    preview.innerHTML = "✔ This project will be <strong>Featured</strong>.";
    preview.classList.add("ok");
  } else {
    preview.innerHTML = "Add both links to qualify as <strong>Featured</strong>.";
    preview.classList.remove("ok");
  }
}

/** Custom rules beyond what HTML attributes can express. Returns "" if OK. */
function customError(field) {
  const value = field.value.trim();
  switch (field.name) {
    case "title": {
      if (!value) return "";
      const semester = $("#pSemester").value;
      const dup = state.projects.some((p) =>
        p.id !== state.editingId && normalise(p.title) === normalise(value) && (!semester || p.semester === semester));
      if (dup) return semester
        ? `"${value}" already exists in ${semester}. Choose another title.`
        : `"${value}" already exists. Pick a semester or change the title.`;
      return "";
    }
    case "members": {
      const names = splitList(value);
      if (!value) return "";
      if (names.length < MIN_TEAM || names.length > MAX_TEAM)
        return `Teams must have ${MIN_TEAM}–${MAX_TEAM} members (you entered ${names.length}).`;
      if (names.some((n) => n.length < 3 || !/^[A-Za-z][A-Za-z .'-]*$/.test(n)))
        return "Use full names with letters only, separated by commas.";
      const unique = new Set(names.map(normalise));
      if (unique.size !== names.length) return "The same member is listed twice.";
      return "";
    }
    case "tags": {
      const tags = splitList(value);
      if (!value) return "";
      if (tags.length > MAX_TAGS) return `Use at most ${MAX_TAGS} tags (you entered ${tags.length}).`;
      if (tags.some((t) => t.length > 20)) return "Each tag must be 20 characters or fewer.";
      return "";
    }
    case "summary":
      if (value && value.length < 20) return "Summary must be at least 20 characters (spaces at the ends don't count).";
      return "";
    default:
      return "";
  }
}

function friendlyMessage(field) {
  const v = field.validity;
  const label = field.labels[0] ? field.labels[0].textContent.replace("*", "").trim() : field.name;
  if (v.valueMissing) return `${label} is required.`;
  if (v.typeMismatch && field.type === "email") return "Enter a valid email address, e.g. name@example.edu.";
  if (v.typeMismatch && field.type === "url") return "Enter a full URL starting with https://";
  if (v.patternMismatch && field.name === "repo") return "Use a GitHub link like https://github.com/user/repo";
  if (v.patternMismatch && field.name === "course") return "Course code must look like CS344 or SE-312.";
  if (v.tooShort) return `${label} must be at least ${field.minLength} characters.`;
  if (v.tooLong) return `${label} must be at most ${field.maxLength} characters.`;
  return field.validationMessage;
}

function validateField(field) {
  if (!field.name) return true;
  field.setCustomValidity(customError(field));
  const errEl = document.getElementById(field.id + "Err");
  const ok = field.checkValidity();
  if (errEl) errEl.textContent = ok ? "" : friendlyMessage(field);
  if (ok) field.removeAttribute("aria-invalid");
  else field.setAttribute("aria-invalid", "true");
  return ok;
}

async function handleSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const fields = [...form.querySelectorAll("input, select, textarea")];
  const results = fields.map(validateField);
  const status = $("#formStatus");

  if (results.includes(false)) {
    const firstBad = fields[results.indexOf(false)];
    firstBad.focus();
    announce(`Please fix ${results.filter((r) => !r).length} highlighted field(s).`, true);
    return;
  }

  const data = new FormData(form);
  const payload = {
    title: data.get("title").trim(),
    category: data.get("category"),
    semester: data.get("semester"),
    course: data.get("course").trim().toUpperCase(),
    summary: data.get("summary").trim(),
    tags: [...new Set(splitList(data.get("tags")))],
    members: splitList(data.get("members")),
    email: data.get("email").trim(),
    repo: data.get("repo").trim(),
    demo: data.get("demo").trim()
  };

  const editing = state.editingId;
  const submitBtn = $("#submitBtn");
  submitBtn.disabled = true;
  announce(editing ? "Saving changes…" : "Adding project…");
  try {
    const body = await apiFetch(editing ? `${API}?id=${editing}` : API, {
      method: editing ? "PUT" : "POST",
      body: JSON.stringify(payload)
    });
    const saved = body.data;
    if (editing) state.projects = state.projects.map((p) => (p.id === editing ? saved : p));
    else state.projects.push(saved);

    form.reset();
    // reset handler clears status asynchronously, so set it afterwards
    setTimeout(() => {
      announce(`"${saved.title}" was ${editing ? "updated" : "added"}${saved.featured ? " as a Featured project" : ""}.`);
    }, 10);
    resetFilters();
    $("#filterForm").reset();
    renderAll();
  } catch (err) {
    // show server-side validation errors next to the matching fields
    Object.entries(err.errors).forEach(([name, msg]) => {
      const field = document.getElementById(FIELD_IDS[name]);
      const errEl = field && document.getElementById(field.id + "Err");
      if (errEl) { errEl.textContent = msg; field.setAttribute("aria-invalid", "true"); }
    });
    const firstId = Object.keys(err.errors).map((n) => FIELD_IDS[n]).find(Boolean);
    if (firstId) document.getElementById(firstId).focus();
    announce(err.message, true);
  } finally {
    submitBtn.disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", init);
