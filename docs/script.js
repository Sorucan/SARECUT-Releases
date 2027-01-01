"use strict";

/* SARECUT — website statis
   - Toggle bahasa ID/EN memakai atribut data-id / data-en pada elemen.
   - Tombol unduh membaca releases.json lokal. Bila "url" kosong,
     tombol tampil "Coming Soon" dan nonaktif (tanpa tautan palsu).
   - Tidak ada token/kredensial apa pun di file ini. */

var currentLang = "id";
var releaseData = null;

var DOWNLOAD_KEYS = {
  "dl-android": { key: "android_apk", meta: "meta-android" },
  "dl-windows-installer": { key: "windows_installer", meta: "meta-windows-installer" },
  "dl-windows-portable": { key: "windows_portable", meta: "meta-windows-portable" }
};

function applyLanguage(lang) {
  currentLang = lang === "en" ? "en" : "id";
  document.documentElement.lang = currentLang;

  var nodes = document.querySelectorAll("[data-id][data-en]");
  nodes.forEach(function (node) {
    node.textContent = node.getAttribute("data-" + currentLang);
  });

  document.querySelectorAll(".lang-toggle button").forEach(function (btn) {
    var active = btn.getAttribute("data-lang") === currentLang;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });

  try { localStorage.setItem("sarecut-lang", currentLang); } catch (e) { /* abaikan */ }
  renderDownloads();
}

function formatBytes(bytes) {
  if (!bytes || typeof bytes !== "number" || bytes <= 0) return "";
  var units = ["B", "KB", "MB", "GB"];
  var i = 0;
  var size = bytes;
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i += 1; }
  return size.toFixed(size >= 100 ? 0 : 1) + " " + units[i];
}

function renderDownloads() {
  var downloads = (releaseData && releaseData.downloads) || {};

  Object.keys(DOWNLOAD_KEYS).forEach(function (buttonId) {
    var cfg = DOWNLOAD_KEYS[buttonId];
    var btn = document.getElementById(buttonId);
    var meta = document.getElementById(cfg.meta);
    if (!btn) return;

    var item = downloads[cfg.key] || {};
    var url = typeof item.url === "string" ? item.url.trim() : "";
    var label = btn.getAttribute("data-label-" + currentLang) || "Download";

    if (url) {
      btn.href = url;
      btn.removeAttribute("aria-disabled");
      btn.classList.remove("is-disabled");
      btn.textContent = label;
      btn.setAttribute("rel", "noopener");
    } else {
      /* Belum diterbitkan: Coming Soon, tanpa tautan palsu. */
      btn.removeAttribute("href");
      btn.setAttribute("aria-disabled", "true");
      btn.classList.add("is-disabled");
      btn.textContent = "Coming Soon";
    }

    if (meta) {
      var parts = [];
      var size = item.size_human || formatBytes(item.size_bytes);
      if (url && size) parts.push(size);
      if (url && item.sha256) parts.push("SHA-256: " + item.sha256);
      if (!url) {
        parts.push(currentLang === "en"
          ? "Not published yet."
          : "Belum diterbitkan.");
      }
      meta.textContent = parts.join(" · ");
    }
  });

  if (releaseData && releaseData.version) {
    document.querySelectorAll("[data-release-version]").forEach(function (el) {
      el.textContent = releaseData.version;
    });
  }

  var dateEl = document.querySelector("[data-release-date]");
  if (dateEl) {
    if (releaseData && releaseData.released_at) {
      dateEl.textContent = "(" + releaseData.released_at + ")";
    } else {
      dateEl.textContent = "";
    }
  }
}

var ASSET_KEYS = {
  "SARECUT.apk": "android_apk",
  "SARECUT-Setup-1.2.0.exe": "windows_installer",
  "SARECUT-1.2.0-portable.zip": "windows_portable"
};

function loadFromGitHubApi() {
  return fetch("https://api.github.com/repos/Sorucan/SARECUT-Releases/releases/latest", {
    headers: { "Accept": "application/vnd.github+json" }
  }).then(function (res) {
    if (!res.ok) throw new Error("GitHub API HTTP " + res.status);
    return res.json();
  }).then(function (rel) {
    var downloads = {};
    (rel.assets || []).forEach(function (asset) {
      var key = ASSET_KEYS[asset.name];
      if (!key && /Setup-.*\.exe$/.test(asset.name)) key = "windows_installer";
      if (!key && /portable\.zip$/.test(asset.name)) key = "windows_portable";
      if (!key && asset.name === "SARECUT.apk") key = "android_apk";
      if (key) {
        downloads[key] = {
          file_name: asset.name,
          size_bytes: asset.size,
          url: asset.browser_download_url,
          sha256: (releaseData && releaseData.downloads && releaseData.downloads[key] &&
            releaseData.downloads[key].file_name === asset.name)
            ? releaseData.downloads[key].sha256 : ""
        };
      }
    });
    if (!Object.keys(downloads).length) throw new Error("Tidak ada asset unduhan");
    return {
      version: String(rel.tag_name || "").replace(/^v/, ""),
      released_at: String(rel.published_at || "").slice(0, 10),
      downloads: downloads
    };
  });
}

function loadReleases() {
  fetch("releases.json", { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("releases.json HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      releaseData = data;
      renderDownloads();
      return loadFromGitHubApi().then(function (latest) {
        releaseData = latest;
        renderDownloads();
      }).catch(function () { /* tetap pakai releases.json */ });
    })
    .catch(function () {
      /* releases.json tidak terjangkau (mis. dibuka via file://):
         tombol tetap Coming Soon, versi bawaan di HTML tetap tampil. */
      releaseData = null;
      renderDownloads();
    });
}

document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll(".lang-toggle button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyLanguage(btn.getAttribute("data-lang"));
    });
  });

  var saved = null;
  try { saved = localStorage.getItem("sarecut-lang"); } catch (e) { /* abaikan */ }
  applyLanguage(saved === "en" ? "en" : "id");
  loadReleases();
});
