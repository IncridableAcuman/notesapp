const STORAGE_KEY = "notesapp-notes-v1";
const VALID_COLORS = ["yellow", "green", "blue", "pink", "purple", "white"];

// --- DOM ---
const form = document.getElementById("noteForm");
const titleInput = document.getElementById("noteTitle");
const contentInput = document.getElementById("noteContent");
const pinnedInput = document.getElementById("notePinned");
const saveBtn = document.getElementById("saveBtn");
const cancelBtn = document.getElementById("cancelBtn");
const formTitle = document.getElementById("formTitle");
const searchInput = document.getElementById("searchInput");
const notesGrid = document.getElementById("notesGrid");
const emptyState = document.getElementById("emptyState");
const emptyTitle = document.getElementById("emptyTitle");
const emptyText = document.getElementById("emptyText");
const totalCountEl = document.getElementById("totalCount");
const pinnedCountEl = document.getElementById("pinnedCount");
const clearAllBtn = document.getElementById("clearAllBtn");
const toastEl = document.getElementById("toast");

const modal = document.getElementById("confirmModal");
const confirmText = document.getElementById("confirmText");
const confirmOk = document.getElementById("confirmOk");
const confirmCancel = document.getElementById("confirmCancel");

// --- State ---
let notes = loadNotes();
let editingId = null;
let currentFilter = "all"; // "all" | "pinned"
let searchQuery = "";
let pendingAction = null; // { type: "delete", id } | { type: "clearAll" }
let toastTimer = null;

// Seed example notes only on very first run
if (localStorage.getItem(STORAGE_KEY + "-seeded") === null) {
  if (notes.length === 0) {
    const now = Date.now();
    notes = [
      {
        id: crypto.randomUUID ? crypto.randomUUID() : String(now),
        title: "👋 Notes App ga xush kelibsiz!",
        content: "Bu sizning birinchi eslatmangiz. Yangi eslatma yaratish uchun yuqoridagi formani to'ldirib, \"Saqlash\" tugmasini bosing.\n\nBarcha eslatmalar brauzerning LocalStorage qismida saqlanadi — sahifani yangilasangiz ham yo'qolmaydi.",
        color: "yellow",
        pinned: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID ? crypto.randomUUID() : String(now + 1),
        title: "💡 Maslahat",
        content: "• Eslatmani tahrirlash uchun \"Tahrirlash\" tugmasini bosing\n• 📌 belgi bilan eslatmani qadaqlashingiz mumkin\n• Yuqoridagi qidiruvdan eslatmalarni toping\n• Rang tanlab eslatmani ajratib ko'rsating",
        color: "blue",
        pinned: false,
        createdAt: now,
        updatedAt: now,
      },
    ];
    saveNotes();
  }
  localStorage.setItem(STORAGE_KEY + "-seeded", "1");
}

// --- LocalStorage ---
function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidNote);
  } catch {
    return [];
  }
}

function isValidNote(n) {
  return n && typeof n.id === "string" && typeof n.title === "string" && typeof n.content === "string";
}

function saveNotes() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch (e) {
    showToast("⚠️ Saqlab bo'lmadi: xotira to'lgan bo'lishi mumkin");
    console.error(e);
  }
}

// --- Helpers ---
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(ts) {
  return new Date(ts).toLocaleString("uz-UZ", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2500);
}

function getSelectedColor() {
  const checked = document.querySelector('input[name="color"]:checked');
  return checked && VALID_COLORS.includes(checked.value) ? checked.value : "yellow";
}

function setColor(color) {
  const radio = document.querySelector(`input[name="color"][value="${color}"]`);
  if (radio) radio.checked = true;
}

// --- Render ---
function getFilteredNotes() {
  const q = searchQuery.trim().toLowerCase();
  return notes
    .filter((n) => (currentFilter === "pinned" ? n.pinned : true))
    .filter((n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
}

function render() {
  const filtered = getFilteredNotes();

  totalCountEl.textContent = `${notes.length} ta eslatma`;
  const pinnedTotal = notes.filter((n) => n.pinned).length;
  pinnedCountEl.textContent = pinnedTotal ? `📌 ${pinnedTotal} ta qadalgan` : "";
  pinnedCountEl.classList.toggle("hidden", pinnedTotal === 0);

  notesGrid.innerHTML = filtered.map((note) => `
    <article class="note-card color-${VALID_COLORS.includes(note.color) ? note.color : "yellow"}" data-id="${note.id}">
      <div class="note-head">
        <h3 class="note-title">${escapeHtml(note.title)}</h3>
        ${note.pinned ? '<span class="note-pin-badge">📌 Qadalgan</span>' : ""}
      </div>
      <p class="note-content">${escapeHtml(note.content)}</p>
      <div class="note-foot">
        <span class="note-date">🕐 ${formatDate(note.updatedAt)}</span>
        <div class="note-actions">
          <button class="icon-btn" data-action="pin" title="${note.pinned ? "Qadashni olib tashlash" : "Qadash"}">${note.pinned ? "📍 Olish" : "📌 Qadash"}</button>
          <button class="icon-btn" data-action="edit">✏️ Tahrirlash</button>
          <button class="icon-btn danger" data-action="delete">🗑️ O'chirish</button>
        </div>
      </div>
    </article>
  `).join("");

  const isEmpty = notes.length === 0;
  const noResults = !isEmpty && filtered.length === 0;
  emptyState.classList.toggle("hidden", !(isEmpty || noResults));

  if (isEmpty) {
    emptyTitle.textContent = "Hali eslatmalar yo'q";
    emptyText.textContent = "Birinchi eslatmangizni yuqoridagi formadan yarating. U brauzeringizda (LocalStorage) saqlanadi.";
  } else if (noResults) {
    emptyTitle.textContent = searchQuery ? "Hech narsa topilmadi 🔍" : "Qadalgan eslatmalar yo'q 📌";
    emptyText.textContent = searchQuery
      ? `"${searchQuery}" bo'yicha eslatma topilmadi. Boshqa so'z bilan qidirib ko'ring.`
      : "📌 belgisi bilan eslatmani qadasangiz, u shu yerda chiqadi.";
  }

  clearAllBtn.classList.toggle("hidden", notes.length === 0);
}

// --- Form: create / update ---
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();
  const content = contentInput.value.trim();
  if (!title || !content) return;

  const color = getSelectedColor();
  const pinned = pinnedInput.checked;
  const now = Date.now();

  if (editingId) {
    const note = notes.find((n) => n.id === editingId);
    if (note) {
      note.title = title;
      note.content = content;
      note.color = color;
      note.pinned = pinned;
      note.updatedAt = now;
    }
    showToast("✅ Eslatma yangilandi");
  } else {
    notes.unshift({
      id: crypto.randomUUID ? crypto.randomUUID() : String(now) + Math.random().toString(36).slice(2),
      title, content, color, pinned,
      createdAt: now, updatedAt: now,
    });
    showToast("✅ Eslatma saqlandi");
  }

  saveNotes();
  resetForm();
  render();
});

function resetForm() {
  form.reset();
  setColor("yellow");
  editingId = null;
  formTitle.textContent = "➕ Yangi eslatma";
  saveBtn.textContent = "💾 Saqlash";
  cancelBtn.classList.add("hidden");
}

cancelBtn.addEventListener("click", () => {
  resetForm();
  showToast("Tahrirlash bekor qilindi");
});

// --- Card actions (event delegation) ---
notesGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const card = btn.closest(".note-card");
  const id = card.dataset.id;
  const note = notes.find((n) => n.id === id);
  if (!note) return;

  if (btn.dataset.action === "pin") {
    note.pinned = !note.pinned;
    saveNotes();
    render();
    showToast(note.pinned ? "📌 Eslatma qadaldı" : "📍 Qadash olib tashlandi");
  }

  if (btn.dataset.action === "edit") {
    editingId = id;
    titleInput.value = note.title;
    contentInput.value = note.content;
    pinnedInput.checked = !!note.pinned;
    setColor(VALID_COLORS.includes(note.color) ? note.color : "yellow");
    formTitle.textContent = "✏️ Eslatmani tahrirlash";
    saveBtn.textContent = "🔄 Yangilash";
    cancelBtn.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
    titleInput.focus();
  }

  if (btn.dataset.action === "delete") {
    pendingAction = { type: "delete", id };
    confirmText.textContent = `"${note.title}" eslatmasi butunlay o'chiriladi.`;
    modal.classList.remove("hidden");
  }
});

// --- Search & filter ---
searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  render();
});

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.filter;
    render();
  });
});

// --- Confirm modal ---
clearAllBtn.addEventListener("click", () => {
  pendingAction = { type: "clearAll" };
  confirmText.textContent = `Barcha ${notes.length} ta eslatma o'chiriladi. Bu amalni qaytarib bo'lmaydi!`;
  modal.classList.remove("hidden");
});

confirmCancel.addEventListener("click", closeModal);
modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

confirmOk.addEventListener("click", () => {
  if (!pendingAction) return closeModal();

  if (pendingAction.type === "delete") {
    notes = notes.filter((n) => n.id !== pendingAction.id);
    if (editingId === pendingAction.id) resetForm();
    showToast("🗑️ Eslatma o'chirildi");
  } else if (pendingAction.type === "clearAll") {
    notes = [];
    resetForm();
    showToast("🗑️ Barcha eslatmalar o'chirildi");
  }

  saveNotes();
  render();
  closeModal();
});

function closeModal() {
  modal.classList.add("hidden");
  pendingAction = null;
}

// --- Init ---
render();
