/**
 * app.js - Entry Point Portal Web CallTag Indonesia
 */

import { getJSON, getElement } from "./lib/croot.js";
import { getApiBaseUrl, shouldProbeLiveApi } from "./lib/apiConfig.js";
import { initReleaseDownloader } from "./modules/releaseDownloader.js";
import { initPhoneLookupModule } from "./modules/phoneLookup.js";
import { initPublicStatsModule } from "./modules/publicStats.js";
import { initEmergencyDirectoryModule } from "./modules/emergencyDirectory.js";
import { initOfficialChannelsModule } from "./modules/officialChannels.js";

export { getApiBaseUrl, shouldProbeLiveApi };

const THEME_KEY = "calltag_web_theme";

const HERO_DEMOS = {
  scam: {
    state: "danger",
    badgeClass: "ct-badge tier-danger",
    badge: "Bahaya Penipuan",
    score: "93/100",
    title: "Kurir Paket Berkas APK",
    phone: "+62 812-9988-7766",
    meta: "#KurirAPK, 24 laporan warga, cocok di SQLite luring",
    action: "Diblokir otomatis oleh Penyaring Panggilan",
    chip: "Ditolak",
  },
  verified: {
    state: "verified",
    badgeClass: "ct-badge tier-clean",
    badge: "Resmi Terverifikasi",
    score: "0/100",
    title: "Kontak OJK 157",
    phone: "+62 811-5715-7157",
    meta: "Terkurasi dari direktori resmi OJK dan daftar putih CallTag",
    action: "Diizinkan berdering walau Mode Fokus aktif",
    chip: "Lolos",
  },
  bypass: {
    state: "bypass",
    badgeClass: "ct-badge tier-suspicious",
    badge: "Smart Bypass",
    score: "—",
    title: "Panggilan Berulang 2×",
    phone: "+62 813-4455-6677",
    meta: "Menelepon dua kali dalam 3 menit dari nomor tak tersimpan",
    action: "Diloloskan agar urusan darurat tidak terlewat",
    chip: "Berdering",
  },
};

function applyTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", next === "dark" ? "#0C1113" : "#0F766E");
  const btn = getElement("theme-toggle");
  if (btn) {
    btn.setAttribute("aria-pressed", String(next === "dark"));
    btn.setAttribute("aria-label", next === "dark" ? "Ganti ke mode terang" : "Ganti ke mode gelap");
    const label = btn.querySelector(".ct-theme-label");
    if (label) label.textContent = next === "dark" ? "Terang" : "Gelap";
  }
}

function initThemeToggle() {
  let saved = "";
  try {
    saved = localStorage.getItem(THEME_KEY) || "";
  } catch {
    saved = "";
  }
  if (saved === "dark" || saved === "light") {
    applyTheme(saved);
  } else {
    const prefersDark =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(prefersDark ? "dark" : "light");
  }

  const btn = getElement("theme-toggle");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Abaikan jika penyimpanan lokal dibatasi
    }
  });
}

function initMobileNav() {
  const nav = getElement("site-nav");
  const toggle = nav?.querySelector(".nav__toggle");
  if (!nav || !toggle) return;

  const setOpen = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Tutup menu navigasi" : "Buka menu navigasi");
  };

  toggle.addEventListener("click", () => {
    setOpen(!nav.classList.contains("is-open"));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("is-open")) {
      setOpen(false);
      toggle.focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (nav.classList.contains("is-open") && !nav.contains(event.target)) {
      setOpen(false);
    }
  });
}

function initHeroDemoSwitcher() {
  const buttons = Array.from(document.querySelectorAll("[data-hero-demo]"));
  const device = document.querySelector(".ct-device");
  if (buttons.length === 0 || !device) return;

  const badgeEl = getElement("hero-demo-badge");
  const scoreEl = getElement("hero-demo-score");
  const titleEl = getElement("hero-demo-title");
  const phoneEl = getElement("hero-demo-phone");
  const metaEl = getElement("hero-demo-meta");
  const actionEl = getElement("hero-demo-action");
  const chipEl = getElement("hero-demo-chip");

  const overlayEl = getElement("hero-demo-overlay");
  let swapTimer = null;

  const selectDemo = (key) => {
    const data = HERO_DEMOS[key] || HERO_DEMOS.scam;
    device.dataset.state = data.state;
    if (badgeEl) {
      badgeEl.className = data.badgeClass;
      badgeEl.textContent = data.badge;
    }
    if (scoreEl) scoreEl.textContent = data.score;
    if (titleEl) titleEl.textContent = data.title;
    if (phoneEl) phoneEl.textContent = data.phone;
    if (metaEl) metaEl.textContent = data.meta;
    if (actionEl) actionEl.textContent = data.action;
    if (chipEl) chipEl.textContent = data.chip;

    if (overlayEl) {
      clearTimeout(swapTimer);
      overlayEl.classList.remove("is-swap");
      void overlayEl.offsetWidth;
      overlayEl.classList.add("is-swap");
      swapTimer = window.setTimeout(() => overlayEl.classList.remove("is-swap"), 220);
    }

    buttons.forEach((btn) => {
      const active = btn.getAttribute("data-hero-demo") === key;
      btn.classList.toggle("is-on", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  };

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      selectDemo(btn.getAttribute("data-hero-demo"));
    });
  });
}

function initChannelTabs() {
  const tabs = Array.from(document.querySelectorAll('#kanal [role="tab"]'));
  if (tabs.length === 0) return;

  const activate = (targetTab, focusTab = false) => {
    const targetIdx = tabs.indexOf(targetTab);
    tabs.forEach((tab, idx) => {
      const selected = idx === targetIdx;
      tab.setAttribute("aria-selected", String(selected));
      tab.setAttribute("tabindex", selected ? "0" : "-1");

      const panel = getElement(`ch-tab-${idx}`);
      const screen = getElement(`ch-scr-${idx}`);
      if (panel) panel.hidden = !selected;
      if (screen) screen.hidden = !selected;
    });
    if (focusTab) targetTab.focus();
  };

  tabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => activate(tab, false));
    tab.addEventListener("keydown", (event) => {
      let nextIdx = idx;
      if (event.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
      else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") nextIdx = 0;
      else if (event.key === "End") nextIdx = tabs.length - 1;
      else return;
      event.preventDefault();
      activate(tabs[nextIdx], true);
    });
  });
}

async function checkBackendHealth(force = false) {
  const statusEl = getElement("backend-connection-pill");
  if (!statusEl) return;

  const baseUrl = getApiBaseUrl();
  if (!force && !shouldProbeLiveApi(baseUrl)) {
    statusEl.dataset.state = "open";
    statusEl.textContent = "Mode data lokal";
    return;
  }

  statusEl.dataset.state = "work";
  statusEl.textContent = "Menghubungkan";

  const res = await getJSON(`${baseUrl}/health`, { timeoutMs: 8000 });
  if (res.ok) {
    statusEl.dataset.state = "done";
    statusEl.textContent = "API Aktif";
  } else {
    statusEl.dataset.state = "open";
    statusEl.textContent = "Mode data lokal";
  }
}

function initInteractiveSwitches() {
  const switches = Array.from(document.querySelectorAll(".ui-toggles .ui-switch"));
  const summary = getElement("protection-preview-summary");

  const updateSummary = () => {
    if (!summary) return;
    const active = switches.filter((b) => b.classList.contains("is-on")).length;
    summary.textContent = `${active} dari ${switches.length} aktif`;
  };

  switches.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = !btn.classList.contains("is-on");
      btn.classList.toggle("is-on", next);
      btn.setAttribute("aria-checked", String(next));
      updateSummary();
    });
  });

  updateSummary();
}

function initNavScrollSpy() {
  const navLinks = Array.from(
    document.querySelectorAll(".nav__links > .nav__item > .nav__link[href^='#']")
  );
  if (navLinks.length === 0) return;

  const targets = navLinks
    .map((link) => {
      const id = link.getAttribute("href").slice(1);
      const sec = document.getElementById(id);
      return sec ? { link, sec } : null;
    })
    .filter(Boolean);

  const updateCurrent = () => {
    const mid = window.scrollY + 180;
    let activeLink = null;
    if (window.scrollY >= 240) {
      for (const item of targets) {
        const top = item.sec.offsetTop;
        const bottom = top + item.sec.offsetHeight;
        if (mid >= top && mid < bottom) {
          activeLink = item.link;
          break;
        }
      }
      if (!activeLink && targets.length > 0) {
        for (const item of targets) {
          if (mid >= item.sec.offsetTop) activeLink = item.link;
        }
      }
    }
    navLinks.forEach((l) => {
      if (l === activeLink) l.setAttribute("aria-current", "page");
      else l.removeAttribute("aria-current");
    });
  };

  window.addEventListener("scroll", updateCurrent, { passive: true });
  window.addEventListener("resize", updateCurrent, { passive: true });
  updateCurrent();
}

let activeScrollCancel = null;

function flashDownloadTarget(sectionId) {
  if (sectionId !== "unduh") return;
  const panel = document.querySelector("#unduh .ct-unduh-panel");
  if (!panel) return;
  panel.classList.remove("ct-target-flash");
  void panel.offsetWidth;
  panel.classList.add("ct-target-flash");
  window.setTimeout(() => panel.classList.remove("ct-target-flash"), 760);
}

function smoothScrollToElement(target, sectionId) {
  const prefersReduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const topY =
    sectionId === "top"
      ? 0
      : Math.max(
          0,
          Math.min(
            target.getBoundingClientRect().top + window.scrollY - 64,
            document.documentElement.scrollHeight - window.innerHeight
          )
        );

  if (activeScrollCancel) {
    activeScrollCancel();
    activeScrollCancel = null;
  }

  if (prefersReduced || typeof window.requestAnimationFrame !== "function") {
    window.scrollTo(0, topY);
    flashDownloadTarget(sectionId);
    return;
  }

  const startY = window.scrollY;
  const delta = topY - startY;
  if (Math.abs(delta) < 4) {
    flashDownloadTarget(sectionId);
    return;
  }

  const duration = Math.min(720, Math.max(360, Math.abs(delta) * 0.24));
  const startTime = performance.now();
  let rafId = 0;

  const stopOnUserInput = () => {
    if (activeScrollCancel) {
      activeScrollCancel();
      activeScrollCancel = null;
    }
  };

  const cleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener("wheel", stopOnUserInput);
    window.removeEventListener("touchstart", stopOnUserInput);
    window.removeEventListener("keydown", stopOnUserInput);
  };

  activeScrollCancel = cleanup;
  window.addEventListener("wheel", stopOnUserInput, { passive: true });
  window.addEventListener("touchstart", stopOnUserInput, { passive: true });
  window.addEventListener("keydown", stopOnUserInput);

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const step = (now) => {
    const progress = Math.min(1, Math.max(0, (now - startTime) / duration));
    window.scrollTo(0, startY + delta * easeOutCubic(progress));
    if (progress < 1) rafId = requestAnimationFrame(step);
    else {
      cleanup();
      activeScrollCancel = null;
      flashDownloadTarget(sectionId);
    }
  };

  step(startTime);
}

function initSmoothAnchorScroll() {
  document.addEventListener("click", (event) => {
    const link = event.target?.closest?.('a[href^="#"]');
    if (!link) return;
    const href = link.getAttribute("href");
    if (!href || href === "#") return;
    const sectionId = href.slice(1);
    const target =
      sectionId === "top"
        ? document.getElementById("top") || document.documentElement
        : document.getElementById(sectionId);
    if (!target) return;

    event.preventDefault();

    const openNav = document.querySelector(".nav.is-open");
    if (openNav) {
      openNav.classList.remove("is-open");
      openNav.querySelector(".nav__toggle")?.setAttribute("aria-expanded", "false");
    }

    if (event.detail > 0 && typeof link.blur === "function") link.blur();
    if (window.history?.pushState && window.location.hash !== href) {
      window.history.pushState(null, "", href);
    }
    smoothScrollToElement(target, sectionId);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initThemeToggle();
  initMobileNav();
  initHeroDemoSwitcher();
  initChannelTabs();
  initInteractiveSwitches();
  initNavScrollSpy();
  initSmoothAnchorScroll();

  if (getElement("backend-connection-pill")) checkBackendHealth();
  if (getElement("btn-download-apk")) initReleaseDownloader();
  if (getElement("lookup-result-container")) initPhoneLookupModule(getApiBaseUrl);
  if (getElement("stat-indexed-phones")) initPublicStatsModule(getApiBaseUrl);
  if (getElement("national-emergency-grid")) initEmergencyDirectoryModule(getApiBaseUrl);
  if (getElement("official-channels-source-badge")) initOfficialChannelsModule(getApiBaseUrl);
});
