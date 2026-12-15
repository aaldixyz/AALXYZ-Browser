
/* =====================================
   AALXYZ BROWSER - MAIN JAVASCRIPT
   Cocok dengan index.html dan style.css
===================================== */

const $ = (id) => document.getElementById(id);

let bookmarks = JSON.parse(localStorage.getItem("aalxyz_bookmarks") || "[]");
let historyList = JSON.parse(localStorage.getItem("aalxyz_history") || "[]");

let tabs = [
  { id: 1, title: "Beranda", url: "", incognito: false }
];

let activeTab = 1;
let nextTabId = 2;
let incognitoMode = false;
let desktopMode = false;
let toastTimer;

// Simpan data
function saveData() {
  localStorage.setItem("aalxyz_bookmarks", JSON.stringify(bookmarks));
  localStorage.setItem("aalxyz_history", JSON.stringify(historyList));
}

// Notifikasi
function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2400);
}

// Ambil tab aktif
function currentTab() {
  return tabs.find(tab => tab.id === activeTab);
}

// Tampilkan halaman New Tab
function showNewTabPage() {
  document.body.classList.add("newtab-mode");

  if ($("address")) $("address").value = "";
  if ($("desktopAddress")) $("desktopAddress").value = "";

  updateNewTabWidgets();
}

// Tampilkan halaman utama
function showNormalHome() {
  document.body.classList.remove("newtab-mode");
}

// Render tab bagian atas
function renderTabs() {
  const container = $("tabsList");
  if (!container) return;

  container.innerHTML = "";

  tabs.forEach(tab => {
    const item = document.createElement("div");
    item.className = "browser-tab";

    if (tab.id === activeTab) {
      item.classList.add("active");
    }

    const title = document.createElement("span");
    title.textContent = tab.title || "Tab Baru";
    title.onclick = () => switchTab(tab.id);

    const close = document.createElement("button");
    close.textContent = "×";
    close.onclick = (event) => {
      event.stopPropagation();
      closeTab(tab.id);
    };

    item.appendChild(title);
    item.appendChild(close);
    container.appendChild(item);
  });
}

// Tab baru
function newTab() {
  const tab = {
    id: nextTabId++,
    title: "Tab Baru",
    url: "",
    incognito: incognitoMode
  };

  tabs.push(tab);
  activeTab = tab.id;

  renderTabs();
  showNewTabPage();
  showToast("Tab baru dibuka");

  if (window.AndroidBridge?.newTab) {
    window.AndroidBridge.newTab();
  }
}

// Pindah tab
function switchTab(id) {
  const tab = tabs.find(item => item.id === id);
  if (!tab) return;

  activeTab = id;
  incognitoMode = tab.incognito;

  renderTabs();

  if (tab.url) {
    showNormalHome();
    if ($("address")) $("address").value = tab.url;
  } else {
    showNewTabPage();
  }
}

// Tutup tab
function closeTab(id) {
  if (tabs.length === 1) {
    tabs[0].url = "";
    tabs[0].title = "Beranda";
    activeTab = tabs[0].id;
    renderTabs();
    showNewTabPage();
    return;
  }

  const index = tabs.findIndex(tab => tab.id === id);
  if (index === -1) return;

  tabs.splice(index, 1);

  if (activeTab === id) {
    const next = tabs[Math.max(0, index - 1)];
    switchTab(next.id);
  } else {
    renderTabs();
  }

  showToast("Tab ditutup");
}

// Ubah teks menjadi URL atau pencarian
function normalizeAddress(value) {
  let input = value.trim();
  if (!input) return "";

  if (/^https?:\/\//i.test(input)) {
    return input;
  }

  if (/^localhost(:\d+)?(\/.*)?$/i.test(input)) {
    return "http://" + input;
  }

  if (
    /^[\w-]+(\.[\w-]+)+(\/.*)?$/i.test(input) &&
    !input.includes(" ")
  ) {
    return "https://" + input;
  }

  return "https://www.google.com/search?q=" +
    encodeURIComponent(input);
}

// Navigasi website
function navigate(address) {
  const url = normalizeAddress(address);
  if (!url) {
    showToast("Masukkan alamat website dahulu");
    return;
  }

  const tab = currentTab();
  if (!tab) return;

  tab.url = url;
  tab.title = getDomain(url);

  showNormalHome();

  if ($("address")) $("address").value = url;

  // Simpan riwayat kecuali mode incognito
  if (!tab.incognito) {
    historyList.unshift({
      title: tab.title,
      url: url,
      date: new Date().toLocaleString("id-ID")
    });

    historyList = historyList.slice(0, 100);
    saveData();
    renderHistory();
  }

  renderTabs();

  // Android WebView Bridge
  if (window.AndroidBridge?.navigate) {
    window.AndroidBridge.navigate(url);
  } else {
    // Preview SPCK: buka website di tab/browser eksternal
    const opened = window.open(url, "_blank");

    if (!opened) {
      showToast("Browser memblokir tab baru. Coba buka melalui APK.");
    }
  }
}

function getDomain(url) {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return "Website";
  }
}

// Tombol cari halaman utama
function goToAddress() {
  navigate($("address")?.value || "");
}

// Tombol cari New Tab
function desktopSearch() {
  navigate($("desktopAddress")?.value || "");
}

// Kembali ke beranda
function browserHome() {
  const tab = currentTab();
  if (!tab) return;

  tab.url = "";
  tab.title = "Beranda";

  if (window.AndroidBridge?.home) {
    window.AndroidBridge.home();
  }

  renderTabs();
  showNewTabPage();
}

// Tombol Back
function browserBack() {
  if (window.AndroidBridge?.back) {
    window.AndroidBridge.back();
  } else {
    window.history.back();
    showToast("Kembali");
  }
}

// Tombol Forward
function browserForward() {
  if (window.AndroidBridge?.forward) {
    window.AndroidBridge.forward();
  } else {
    window.history.forward();
    showToast("Maju");
  }
}

// Bookmark
function showBookmarks() {
  openPanel("Bookmark");
  renderBookmarks();
}

// Simpan bookmark
function saveBookmark() {
  const tab = currentTab();

  if (!tab || !tab.url) {
    showToast("Buka website dahulu untuk menyimpan");
    return;
  }

  if (bookmarks.some(item => item.url === tab.url)) {
    showToast("Website sudah tersimpan");
    return;
  }

  bookmarks.unshift({
    title: tab.title,
    url: tab.url
  });

  saveData();
  renderBookmarks();
  updateNewTabWidgets();
  showToast("Bookmark berhasil disimpan");
}

// Tampilkan bookmark
function renderBookmarks() {
  const content = $("panelContent");
  if (!content) return;

  content.innerHTML = "";

  if (!bookmarks.length) {
    content.innerHTML =
      '<div class="panel-empty">Belum ada bookmark tersimpan.</div>';
    return;
  }

  bookmarks.forEach((item, index) => {
    const entry = document.createElement("div");
    entry.className = "panel-entry";

    const info = document.createElement("div");
    info.innerHTML =
      `<b>${escapeHTML(item.title)}</b>
       <div class="entry-url">${escapeHTML(item.url)}</div>`;

    const open = document.createElement("button");
    open.textContent = "Buka";
    open.onclick = () => {
      closePanel();
      navigate(item.url);
    };

    const remove = document.createElement("button");
    remove.textContent = "Hapus";
    remove.onclick = () => {
      bookmarks.splice(index, 1);
      saveData();
      renderBookmarks();
      updateNewTabWidgets();
      showToast("Bookmark dihapus");
    };

    entry.append(info, open, remove);
    content.appendChild(entry);
  });
}

// History
function showHistory() {
  openPanel("History");
  renderHistoryPanel();
}

function renderHistoryPanel() {
  const content = $("panelContent");
  if (!content) return;

  content.innerHTML = "";

  if (!historyList.length) {
    content.innerHTML =
      '<div class="panel-empty">Belum ada riwayat browsing.</div>';
    return;
  }

  historyList.forEach(item => {
    const entry = document.createElement("div");
    entry.className = "panel-entry";

    const info = document.createElement("div");
    info.innerHTML =
      `<b>${escapeHTML(item.title)}</b>
       <div class="entry-url">${escapeHTML(item.url)}</div>
       <small>${escapeHTML(item.date || "")}</small>`;

    const open = document.createElement("button");
    open.textContent = "Buka";
    open.onclick = () => {
      closePanel();
      navigate(item.url);
    };

    entry.append(info, open);
    content.appendChild(entry);
  });
}

// Riwayat di halaman utama
function renderHistory() {
  const container = $("historyList");
  if (!container) return;

  container.innerHTML = "";

  if (!historyList.length) {
    container.innerHTML =
      '<div class="empty">Belum ada riwayat pencarian.</div>';
    return;
  }

  historyList.slice(0, 5).forEach(item => {
    const entry = document.createElement("div");
    entry.className = "history-item";
    entry.textContent = item.title + " — " + item.url;
    entry.onclick = () => navigate(item.url);
    container.appendChild(entry);
  });
}

// Hapus riwayat
function clearHistory() {
  historyList = [];
  saveData();
  renderHistory();
  renderHistoryPanel();
  updateNewTabWidgets();
  showToast("Riwayat berhasil dibersihkan");
}

// Panel bawah
function openPanel(title) {
  $("panelTitle").textContent = title;
  $("panelOverlay").classList.add("active");
}

function closePanel() {
  $("panelOverlay").classList.remove("active");
}

function overlayClose(event) {
  if (event.target === $("panelOverlay")) {
    closePanel();
  }
}

// Mode gelap/terang
function toggleTheme() {
  document.body.classList.toggle("light");

  const light = document.body.classList.contains("light");
  localStorage.setItem("aalxyz_theme", light ? "light" : "dark");

  showToast(light ? "Mode terang aktif" : "Mode gelap aktif");
}

// Incognito
function toggleIncognito() {
  incognitoMode = !incognitoMode;

  const tab = currentTab();
  if (tab) tab.incognito = incognitoMode;

  renderTabs();

  showToast(
    incognitoMode
      ? "Mode penyamaran aktif untuk tab ini"
      : "Mode penyamaran dimatikan"
  );

  if (window.AndroidBridge?.setIncognito) {
    window.AndroidBridge.setIncognito(incognitoMode);
  }
}

// Desktop mode
function toggleDesktop() {
  desktopMode = !desktopMode;

  if (window.AndroidBridge?.setDesktopMode) {
    window.AndroidBridge.setDesktopMode(desktopMode);
    showToast(desktopMode ? "Desktop Mode aktif" : "Desktop Mode mati");
  } else {
    showToast("Desktop Mode tersedia setelah APK WebView dibuat");
  }
}

// Downloads
function showDownloads() {
  if (window.AndroidBridge?.showDownloads) {
    window.AndroidBridge.showDownloads();
  } else {
    openPanel("Downloads");
    $("panelContent").innerHTML =
      '<div class="panel-empty">Daftar unduhan tersedia setelah fitur Android APK dihubungkan.</div>';
  }
}

// Widget New Tab
function updateNewTabWidgets() {
  if ($("newTabBookmarkCount")) {
    $("newTabBookmarkCount").textContent =
      bookmarks.length + " saved websites";
  }

  if ($("newTabHistoryCount")) {
    $("newTabHistoryCount").textContent =
      historyList.length + " visited websites";
  }
}

// Jam dan tanggal
function updateNewTabClock() {
  const now = new Date();

  if ($("newTabClock")) {
    $("newTabClock").textContent =
      now.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      });
  }

  if ($("newTabDate")) {
    $("newTabDate").textContent =
      now.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      });
  }
}

// Escape HTML agar teks website aman ditampilkan
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// Animasi ripple tombol
document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;

  const ripple = document.createElement("span");
  ripple.className = "ripple";

  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);

  ripple.style.width = size + "px";
  ripple.style.height = size + "px";
  ripple.style.left = (event.clientX - rect.left - size / 2) + "px";
  ripple.style.top = (event.clientY - rect.top - size / 2) + "px";

  button.appendChild(ripple);
  setTimeout(() => ripple.remove(), 600);
});

// Inisialisasi aplikasi
function initBrowser() {
  const savedTheme = localStorage.getItem("aalxyz_theme");

  if (savedTheme === "light") {
    document.body.classList.add("light");
  }

  renderTabs();
  renderHistory();
  updateNewTabWidgets();
  updateNewTabClock();

  setInterval(updateNewTabClock, 1000);
}

initBrowser();
