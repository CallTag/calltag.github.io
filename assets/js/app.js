/**
 * app.js - Entry Point Portal Web CallTag Indonesia
 */

import {
  getJSON,
  getValue,
  setValue,
  onClick,
  getElement,
} from "./lib/croot.js";
import { initReleaseDownloader } from "./modules/releaseDownloader.js";
import { initPhoneLookupModule, executePhoneLookup } from "./modules/phoneLookup.js";
import { initPublicStatsModule } from "./modules/publicStats.js";
import { initEmergencyDirectoryModule } from "./modules/emergencyDirectory.js";
import { initOfficialChannelsModule } from "./modules/officialChannels.js";

const DEFAULT_API_BASE_URL = "http://localhost:8080";

export function getApiBaseUrl() {
  const saved = localStorage.getItem("calltag_api_base_url");
  const raw = (saved || DEFAULT_API_BASE_URL).trim();
  return raw.replace(/\/+$/, "");
}

export function shouldProbeLiveApi() {
  return (
    Boolean(localStorage.getItem("calltag_api_base_url")) ||
    window.location.hostname === "localhost"
  );
}

async function checkBackendHealth(force = false) {
  const statusEl = getElement("backend-connection-pill");
  if (!statusEl) return;

  if (!force && !shouldProbeLiveApi()) {
    statusEl.dataset.state = "open";
    statusEl.textContent = "Mode data lokal";
    return;
  }

  const baseUrl = getApiBaseUrl();
  statusEl.dataset.state = "work";
  statusEl.textContent = "Menghubungkan";

  const res = await getJSON(`${baseUrl}/health`, { timeoutMs: 2200 });
  if (res.ok) {
    statusEl.dataset.state = "done";
    statusEl.textContent = "API Aktif";
  } else {
    statusEl.dataset.state = "open";
    statusEl.textContent = "Mode data lokal";
  }
}

function initConfigBar() {
  const currentApi = getApiBaseUrl();
  const currentOwner = localStorage.getItem("calltag_gh_owner") || "CallTag";

  setValue("config-api-url-input", currentApi);
  setValue("config-gh-owner-input", currentOwner);

  onClick("btn-toggle-config-bar", () => {
    const bar = getElement("api-config-bar");
    if (!bar) return;
    bar.hidden = !bar.hidden;
  });

  onClick("btn-save-config", async () => {
    const rawNextApi =
      getValue("config-api-url-input").trim().replace(/\/+$/, "") || DEFAULT_API_BASE_URL;
    let parsedUrl;
    try {
      parsedUrl = new URL(rawNextApi);
    } catch (_) {
      parsedUrl = null;
    }
    const isHttpsPage = window.location.protocol === "https:";
    if (
      !parsedUrl ||
      (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") ||
      (isHttpsPage && parsedUrl.protocol !== "https:")
    ) {
      const statusEl = getElement("backend-connection-pill");
      if (statusEl) {
        statusEl.dataset.state = "open";
        statusEl.textContent = isHttpsPage ? "Wajib URL https://" : "URL API tidak valid";
      }
      return;
    }
    const nextApi = parsedUrl.href.replace(/\/+$/, "");
    const nextOwner = getValue("config-gh-owner-input").trim() || "CallTag";

    localStorage.setItem("calltag_api_base_url", nextApi);
    localStorage.setItem("calltag_gh_owner", nextOwner);

    const bar = getElement("api-config-bar");
    if (bar) bar.hidden = true;

    await checkBackendHealth(true);
    await Promise.all([
      initReleaseDownloader(nextOwner),
      getValue("lookup-phone-input").trim() ? executePhoneLookup(getValue("lookup-phone-input"), getApiBaseUrl) : Promise.resolve(),
      initPublicStatsModule(getApiBaseUrl, true),
      initEmergencyDirectoryModule(getApiBaseUrl),
      initOfficialChannelsModule(getApiBaseUrl, true),
    ]);
  });
}

function initInteractiveSwitches() {
  document.querySelectorAll(".ui-toggles .ui-switch").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = !btn.classList.contains("is-on");
      btn.classList.toggle("is-on", next);
      btn.setAttribute("aria-checked", String(next));
    });
  });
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
    const mid = window.scrollY + window.innerHeight * 0.45;
    let activeLink = null;
    if (window.scrollY >= window.innerHeight * 0.5) {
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
      if (l === activeLink) {
        l.setAttribute("aria-current", "page");
      } else {
        l.removeAttribute("aria-current");
      }
    });
  };

  window.addEventListener("scroll", updateCurrent, { passive: true });
  window.addEventListener("resize", updateCurrent, { passive: true });
  updateCurrent();
}

document.addEventListener("DOMContentLoaded", () => {
  initConfigBar();
  initInteractiveSwitches();
  initNavScrollSpy();
  checkBackendHealth();

  initReleaseDownloader();
  initPhoneLookupModule(getApiBaseUrl);
  initPublicStatsModule(getApiBaseUrl);
  initEmergencyDirectoryModule(getApiBaseUrl);
  initOfficialChannelsModule(getApiBaseUrl);
});
