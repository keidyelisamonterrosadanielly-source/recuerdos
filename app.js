const KEYS = {
  entries: "archive_entries_v2",
  polaroids: "archive_polaroids_v2",
  prefs: "archive_prefs_v2",
  bg: "archive_bg_v2",
};

const PALETTE = [
  ["#232323", "#b8b6b0"],
  ["#69b5e8", "#c8ddf0"],
  ["#a78bfa", "#ddd6fe"],
  ["#f472b6", "#fbcfe8"],
  ["#334155", "#94a3b8"],
  ["#facc15", "#fef08a"],
  ["#f3a683", "#f8d5c2"],
  ["#f7d794", "#fbf0d2"],
  ["#78e08f", "#ccefd4"],
  ["#82ccdd", "#d2eef5"],
  ["#b8a9f5", "#e4defd"],
  ["#f5a9c8", "#fbe0eb"],
  ["#e17055", "#f5c2b4"],
  ["#e67e22", "#fad3b0"],
  ["#38a169", "#c6f6d5"],
  ["#3182ce", "#bee3f8"],
  ["#2b6cb0", "#90cdf4"],
  ["#6b46c1", "#d6bcfa"],
];

let entries = loadJson(KEYS.entries, []);
let polaroids = loadJson(KEYS.polaroids, [
  { id: crypto.randomUUID(), label: "", image: "", tilt: -1.5 },
  { id: crypto.randomUUID(), label: "", image: "", tilt: 1.2 },
  { id: crypto.randomUUID(), label: "", image: "", tilt: -0.8 },
  { id: crypto.randomUUID(), label: "", image: "", tilt: 1.6 },
]);

let prefs = loadJson(KEYS.prefs, {
  mode: "light",
  swatchIndex: 0,
});

let draftPrefs = { ...prefs };
let activeTab = "all";
let selectedId = null;

const board = document.getElementById("board");
const emptyState = document.getElementById("emptyState");
const calendarView = document.getElementById("calendarView");
const polaroidGrid = document.getElementById("polaroidGrid");
const bgLayer = document.getElementById("bgLayer");

const uploadModal = document.getElementById("uploadModal");
const uploadForm = document.getElementById("uploadForm");
const customizeModal = document.getElementById("customizeModal");
const viewModal = document.getElementById("viewModal");

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function resolveMode(mode) {
  if (mode === "auto") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return mode;
}

function applyPrefs(p = prefs) {
  document.body.dataset.mode = resolveMode(p.mode);
  const [c1, c2] = PALETTE[p.swatchIndex] || PALETTE[0];
  document.documentElement.style.setProperty("--accent", c1);
  document.documentElement.style.setProperty("--accent-secondary", c2);

  const bg = localStorage.getItem(KEYS.bg);
  bgLayer.style.backgroundImage = bg ? `url(${bg})` : "none";
}

function formatDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function escapeHtml(str = "") {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function render() {
  const isCalendar = activeTab === "calendar";
  board.hidden = isCalendar;
  calendarView.hidden = !isCalendar;

  if (isCalendar) {
    renderCalendar();
    return;
  }

  const list = entries
    .filter((e) => (activeTab === "all" ? true : e.author === activeTab))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  board.innerHTML = "";
  emptyState.hidden = list.length > 0;

  list.forEach((item) => {
    const label = item.author === "keyy" ? "Keyy" : "Ili";
    const card = document.createElement("article");
    card.className = `card card--${item.author}`;
    card.style.setProperty("--tilt", `${item.tilt ?? 0}deg`);
    card.innerHTML = `
      <div class="pin" aria-hidden="true"></div>
      <div class="card-frame">
        <img src="${item.image}" alt="${label}" loading="lazy" />
      </div>
      <div class="card-meta">
        <span class="badge badge--${item.author}">${label}</span>
        <span>${formatDate(item.date)}</span>
      </div>
      ${item.note ? `<p class="card-note">${escapeHtml(item.note)}</p>` : ""}
    `;
    card.addEventListener("click", () => openView(item.id));
    board.appendChild(card);
  });
}

function renderCalendar() {
  polaroidGrid.innerHTML = "";
  polaroids.forEach((p) => {
    const el = document.createElement("article");
    el.className = "polaroid";
    el.style.setProperty("--tilt", `${p.tilt ?? 0}deg`);
    el.innerHTML = `
      <div class="polaroid-pin" aria-hidden="true"></div>
      <button type="button" class="polaroid-remove" title="Quitar">✕</button>
      <div class="polaroid-slot">
        ${
          p.image
            ? `<img src="${p.image}" alt="${escapeHtml(p.label || "Polaroid")}" />`
            : `<div class="polaroid-placeholder">📷</div>`
        }
      </div>
      <input
        type="text"
        class="polaroid-date-input"
        value="${escapeHtml(p.label || "")}"
        placeholder="Escribir fecha..."
        maxlength="24"
      />
    `;

    el.querySelector(".polaroid-slot").addEventListener("click", () => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        p.image = await fileToDataUrl(file);
        saveJson(KEYS.polaroids, polaroids);
        renderCalendar();
      };
      input.click();
    });

    el.querySelector(".polaroid-date-input").addEventListener("input", (e) => {
      p.label = e.target.value;
      saveJson(KEYS.polaroids, polaroids);
    });

    el.querySelector(".polaroid-remove").addEventListener("click", (e) => {
      e.stopPropagation();
      polaroids = polaroids.filter((item) => item.id !== p.id);
      saveJson(KEYS.polaroids, polaroids);
      renderCalendar();
    });

    polaroidGrid.appendChild(el);
  });
}

/* Tabs */
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("is-active"));
    tab.classList.add("is-active");
    activeTab = tab.dataset.tab;
    render();
  });
});

/* Subir foto */
document.getElementById("openUploadBtn").addEventListener("click", () => {
  document.getElementById("dateInput").value = new Date().toISOString().slice(0, 10);
  if (activeTab === "keyy" || activeTab === "ili") {
    uploadForm.querySelector(`input[name="author"][value="${activeTab}"]`).checked = true;
  }
  uploadModal.showModal();
});

document.getElementById("closeUploadBtn").addEventListener("click", () => uploadModal.close());
document.getElementById("cancelUploadBtn").addEventListener("click", () => uploadModal.close());

uploadForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const file = document.getElementById("photoInput").files?.[0];
  if (!file) return;
  const image = await fileToDataUrl(file);
  const author = uploadForm.querySelector('input[name="author"]:checked').value;
  const date = document.getElementById("dateInput").value;
  const note = document.getElementById("noteInput").value.trim();
  const tilt = Number((Math.random() * 4 - 2).toFixed(1));

  entries.push({ id: crypto.randomUUID(), image, author, date, note, tilt });
  try {
    saveJson(KEYS.entries, entries);
    uploadForm.reset();
    uploadModal.close();
    render();
  } catch {
    alert("La imagen es muy pesada para el almacenamiento local.");
  }
});

/* Calendar agregar polaroid */
document.getElementById("addPolaroidBtn").addEventListener("click", () => {
  polaroids.push({
    id: crypto.randomUUID(),
    label: "",
    image: "",
    tilt: Number((Math.random() * 3.6 - 1.8).toFixed(1)),
  });
  saveJson(KEYS.polaroids, polaroids);
  renderCalendar();
});

/* Personalizar */
const swatchGrid = document.getElementById("swatchGrid");

function buildSwatches() {
  swatchGrid.innerHTML = "";
  PALETTE.forEach(([c1, c2], idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "swatch";
    btn.style.setProperty("--c1", c1);
    btn.style.setProperty("--c2", c2);
    if (draftPrefs.swatchIndex === idx) btn.classList.add("is-selected");
    btn.addEventListener("click", () => {
      draftPrefs.swatchIndex = idx;
      buildSwatches();
      applyPrefs(draftPrefs);
    });
    swatchGrid.appendChild(btn);
  });
}

function syncModeButtons() {
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.mode === draftPrefs.mode);
  });
}

document.getElementById("openCustomizeBtn").addEventListener("click", () => {
  draftPrefs = { ...prefs };
  syncModeButtons();
  buildSwatches();
  customizeModal.showModal();
});

document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    draftPrefs.mode = btn.dataset.mode;
    syncModeButtons();
    applyPrefs(draftPrefs);
  });
});

document.getElementById("bgInput").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const dataUrl = await fileToDataUrl(file);
    localStorage.setItem(KEYS.bg, dataUrl);
    applyPrefs(draftPrefs);
  } catch {
    alert("No se pudo guardar ese fondo.");
  }
  e.target.value = "";
});

document.getElementById("removeBgBtn").addEventListener("click", () => {
  localStorage.removeItem(KEYS.bg);
  applyPrefs(draftPrefs);
});

document.getElementById("closeCustomizeBtn").addEventListener("click", () => {
  applyPrefs(prefs);
  customizeModal.close();
});

document.getElementById("cancelCustomizeBtn").addEventListener("click", () => {
  applyPrefs(prefs);
  customizeModal.close();
});

document.getElementById("saveCustomizeBtn").addEventListener("click", () => {
  prefs = { ...draftPrefs };
  saveJson(KEYS.prefs, prefs);
  applyPrefs(prefs);
  customizeModal.close();
});

/* Visor */
function openView(id) {
  const item = entries.find((e) => e.id === id);
  if (!item) return;
  selectedId = id;
  const badge = document.getElementById("viewAuthor");
  badge.textContent = item.author === "keyy" ? "Keyy" : "Ili";
  badge.className = `badge badge--${item.author}`;
  document.getElementById("viewDate").textContent = formatDate(item.date);
  document.getElementById("viewImage").src = item.image;
  document.getElementById("viewNote").textContent = item.note || "";
  viewModal.showModal();
}

document.getElementById("closeViewBtn").addEventListener("click", () => viewModal.close());
document.getElementById("doneViewBtn").addEventListener("click", () => viewModal.close());

document.getElementById("deleteEntryBtn").addEventListener("click", () => {
  if (!selectedId) return;
  entries = entries.filter((e) => e.id !== selectedId);
  saveJson(KEYS.entries, entries);
  viewModal.close();
  render();
});

applyPrefs();
render();