"use strict";

const {blueprint, storage} = JSON.parse(document.getElementById("workspace-blueprint").textContent);
const collections = blueprint.collections;
const byKey = new Map(collections.map(collection => [collection.key, collection]));
const get = id => document.getElementById(id);
const key = "orchestra-app:" + storage;
const usd = new Intl.NumberFormat("en-US", {style: "currency", currency: "USD"});
let active = collections[0];
let editingId = null;
let deletingId = null;
let state = Object.fromEntries(collections.map(collection => [
  collection.key, collection.sample_rows.map((row, index) => ({...row, orchestra_id: "sample-" + index})),
]));
let storageReady = true;
let parentStorage = null;
let overdueOnly = false;

function restore(raw) {
  const previous = JSON.parse(raw || "null");
  if (previous && typeof previous === "object") {
    for (const collection of collections) {
      if (Array.isArray(previous[collection.key])) {
        state[collection.key] = previous[collection.key].filter(row => row && typeof row.orchestra_id === "string");
      }
    }
  }
}

try { restore(localStorage.getItem(key)); }
catch { storageReady = false; }

if (window.parent !== window) {
  window.addEventListener("message", event => {
    if (event.source !== window.parent || event.data?.type !== "orchestra-workspace-preview" || event.data.projectId !== storage || !event.ports[0]) return;
    parentStorage?.close();
    parentStorage = event.ports[0];
    if (typeof event.data.saved === "string" && event.data.saved.length <= 350000) {
      try { restore(event.data.saved); } catch { /* Use initial sample records. */ }
    }
    get("feedback").textContent = "Preview records are saved in this browser.";
    draw();
  });
}

function persist() {
  if (parentStorage) {
    const records = JSON.stringify(state);
    if (records.length <= 350000) parentStorage.postMessage({type:"save", records});
    return;
  }
  if (!storageReady) return;
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    storageReady = false;
  }
}

function el(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function button(text, callback, label) {
  const control = el("button", text, "button");
  control.type = "button";
  control.onclick = callback;
  if (label) control.setAttribute("aria-label", label);
  return control;
}

function option(value, text) {
  const result = el("option", text);
  result.value = value;
  return result;
}

function display(field, data) {
  if (data === undefined || data === null || data === "") return "—";
  if (field.kind === "money" && Number.isFinite(data)) return usd.format(data);
  if (field.kind === "checkbox") return data ? "Yes" : "No";
  if (field.kind === "relation") {
    const target = byKey.get(field.target);
    return String(state[target.key].find(row => row.orchestra_id === data)?.[target.title_field] || "Unavailable");
  }
  return String(data);
}

function title(collection, row) {
  return String(row[collection.title_field] || collection.singular);
}

function dueField() {
  return active.fields.find(field => field.kind === "date" && /due|deadline|pickup|return/.test(field.key));
}

function isOverdue(row) {
  const field = dueField();
  if (!field || !row[field.key] || /^(done|fulfilled|completed?|resolved|closed|cancell?ed)$/i.test(row[active.status_field] || "")) return false;
  const today = new Date();
  const localDate = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  return row[field.key] < localDate;
}

function recordFilter() {
  const search = get("search").value.trim().toLowerCase();
  const status = get("status").value;
  return state[active.key].filter(row => (!status || row[active.status_field] === status)
    && (!overdueOnly || isOverdue(row))
    && (!search || active.fields.some(field => display(field, row[field.key]).toLowerCase().includes(search))));
}

function selectCollection(collection) {
  active = collection;
  overdueOnly = false;
  get("overdue").setAttribute("aria-pressed", "false");
  get("overdue").hidden = !dueField();
  get("search").value = "";
  get("status").replaceChildren(option("", "All statuses"));
  const states = active.fields.find(field => field.key === active.status_field);
  get("status").hidden = !states;
  for (const name of states?.options || []) get("status").append(option(name, name));
  get("description").textContent = active.description;
  get("description").hidden = !active.description;
  get("collection-title").textContent = active.label;
  get("create").textContent = "New " + active.singular;
  get("feedback").textContent = "";
  if (!storageReady && !parentStorage) get("feedback").textContent = "Preview records last for this session.";
  draw();
}

function draw() {
  get("navigation").replaceChildren();
  get("metrics").replaceChildren();
  for (const collection of collections) {
    const current = button(collection.label, () => selectCollection(collection));
    current.className = "";
    if (active === collection) current.setAttribute("aria-current", "true");
    get("navigation").append(current);
    const metric = button("", () => selectCollection(collection), "Open " + collection.label);
    metric.className = "metric";
    metric.append(el("strong", String(state[collection.key].length)), el("span", collection.label));
    get("metrics").append(metric);
  }

  const rows = recordFilter();
  const records = get("records");
  records.replaceChildren();
  get("csv").disabled = rows.length === 0;
  if (!rows.length) {
    records.append(el("p", state[active.key].length ? "No records match this search." : "No records yet. Add your first " + active.singular + ".", "empty"));
    return;
  }
  for (const row of rows) {
    const name = title(active, row);
    const card = el("article", undefined, "record");
    if (isOverdue(row)) card.dataset.overdue = "";
    const content = el("div");
    const details = el("dl");
    for (const field of active.fields.filter(field => field.key !== active.title_field)) {
      if (row[field.key] === undefined || row[field.key] === null || row[field.key] === "") continue;
      if (field.kind === "relation" && row.orchestra_id.startsWith("sample-")
          && !state[field.target].some(target => target.orchestra_id === row[field.key])) continue;
      const item = el("div");
      item.append(el("dt", field.label), el("dd", display(field, row[field.key])));
      details.append(item);
    }
    const heading = el("h3", name);
    if (isOverdue(row)) heading.append(el("small", " · Overdue"));
    content.append(heading, details);
    const actions = el("div", undefined, "actions");
    for (const action of active.actions) {
      if (action.value === row[action.field] || (action.when?.length && !action.when.includes(row[active.status_field]))) continue;
      actions.append(button(action.label, () => apply(row, action), action.label + " " + name));
    }
    actions.append(button("Edit", () => openEditor(row), "Edit " + name));
    actions.append(button("Delete", () => {
      deletingId = row.orchestra_id;
      get("delete-title").textContent = "Delete " + name + "?";
      get("confirmation").showModal();
    }, "Delete " + name));
    card.append(content, actions);
    records.append(card);
  }
}

function makeInput(field, value) {
  let input;
  if (field.kind === "long_text") {
    input = el("textarea");
    input.rows = 3;
    input.maxLength = 1000;
  } else if (field.kind === "select" || field.kind === "relation") {
    input = el("select");
    const choices = field.kind === "select" ? field.options.map(value => [value, value]) : state[field.target].map(row => [row.orchestra_id, title(byKey.get(field.target), row)]);
    input.append(option("", choices.length ? "Choose " + field.label.toLowerCase() : "Create a related record first"));
    for (const [id, description] of choices) input.append(option(id, description));
    if (choices.length === 1 && field.required && value === undefined) value = choices[0][0];
    if (field.key === active.status_field && value === undefined) value = choices[0]?.[0];
  } else {
    input = el("input");
    input.type = field.kind === "money" ? "number" : field.kind;
    if (input.type === "number") {
      input.step = field.kind === "money" ? "0.01" : "any";
      if (field.minimum !== null) input.min = String(field.minimum);
      input.max = "1000000000";
    } else if (input.type === "text" || input.type === "email") {
      input.maxLength = 200;
    }
  }
  input.name = field.key;
  input.setAttribute("aria-label", field.label);
  input.required = field.required && field.kind !== "checkbox";
  if (field.kind === "checkbox") input.checked = value === true;
  else input.value = value ?? "";
  return input;
}

function openEditor(row) {
  editingId = row?.orchestra_id ?? null;
  get("editor-title").textContent = editingId ? "Edit " + active.singular : "New " + active.singular;
  get("form-error").textContent = "";
  get("fields").replaceChildren();
  for (const field of active.fields) {
    const label = el("label", field.label);
    label.append(makeInput(field, row?.[field.key]));
    get("fields").append(label);
  }
  get("editor").showModal();
}

function issue(row) {
  for (const field of active.fields) {
    const value = row[field.key];
    if (field.required && field.kind !== "checkbox" && (value === "" || value == null)) return field.label + " is required.";
    if (typeof value === "number" && (!Number.isFinite(value) || value < (field.minimum ?? -1000000000) || value > 1000000000)) {
      return field.label + " is outside the allowed range.";
    }
    if (field.kind === "relation" && value && !state[field.target].some(target => target.orchestra_id === value)) {
      return field.label + " no longer exists.";
    }
  }
  const excluded = active.status_field && active.ignore_conflict_value;
  if (active.unique_together.length && (!excluded || row[active.status_field] !== excluded)) {
    const matches = state[active.key].find(other => other.orchestra_id !== row.orchestra_id
      && (!excluded || other[active.status_field] !== excluded)
      && active.unique_together.every(key => String(other[key] ?? "").trim().toLowerCase() === String(row[key] ?? "").trim().toLowerCase()));
    if (matches) return excluded ? "That slot is already taken. Choose a different time." : "A record already uses that combination.";
  }
  return "";
}

function change(row) {
  const error = issue(row);
  if (error) return error;
  const rows = state[active.key];
  const existing = rows.findIndex(item => item.orchestra_id === row.orchestra_id);
  state[active.key] = existing === -1 ? [row, ...rows] : rows.map((item, index) => index === existing ? row : item);
  persist();
  draw();
  return "";
}

function apply(record, action) {
  const value = action.value ?? (Number(record[action.field] || 0) + action.delta);
  const error = change({...record, [action.field]: value});
  get("feedback").textContent = error || "Updated " + title(active, record) + ".";
}

function confirmDelete() {
  const current = state[active.key].find(row => row.orchestra_id === deletingId);
  if (!current) return;
  const referenced = collections.some(collection => collection.fields.some(field => field.target === active.key
    && state[collection.key].some(row => row[field.key] === deletingId)));
  get("confirmation").close();
  if (referenced) {
    get("feedback").textContent = "This record is used elsewhere. Remove the related records first.";
    return;
  }
  state[active.key] = state[active.key].filter(row => row.orchestra_id !== deletingId);
  persist();
  draw();
  get("feedback").textContent = "Deleted " + title(active, current) + ".";
}

function cell(value) {
  let content = String(value ?? "");
  if (/^\s*[=+\-@]/.test(content)) content = "'" + content;
  return '"' + content.replace(/"/g, '""') + '"';
}

function downloadCsv() {
  const lines = [
    active.fields.map(field => cell(field.label)).join(","),
    ...recordFilter().map(row => active.fields.map(field => cell(display(field, row[field.key]))).join(",")),
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], {type: "text/csv;charset=utf-8"}));
  const link = el("a");
  link.href = url;
  link.download = active.key + ".csv";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

get("record-form").addEventListener("submit", event => {
  event.preventDefault();
  const row = {orchestra_id: editingId ?? crypto.randomUUID()};
  for (const field of active.fields) {
    const input = get("record-form").elements.namedItem(field.key);
    row[field.key] = field.kind === "checkbox" ? input.checked
      : input.type === "number" && input.value ? input.valueAsNumber : input.value.trim();
  }
  const error = change(row);
  get("form-error").textContent = error;
  if (!error) {
    get("editor").close();
    get("feedback").textContent = "Saved " + title(active, row) + ".";
  }
});
get("search").oninput = draw;
get("status").onchange = draw;
get("create").onclick = () => openEditor();
get("cancel").onclick = () => get("editor").close();
get("keep").onclick = () => get("confirmation").close();
get("remove").onclick = confirmDelete;
get("csv").onclick = downloadCsv;
get("overdue").onclick = () => {
  overdueOnly = !overdueOnly;
  get("overdue").setAttribute("aria-pressed", String(overdueOnly));
  draw();
};
get("headline").textContent = blueprint.headline;
get("intro").textContent = blueprint.description;
for (const item of blueprint.limitations) get("limits").append(el("li", item));
get("scope").hidden = blueprint.limitations.length === 0;
selectCollection(active);
