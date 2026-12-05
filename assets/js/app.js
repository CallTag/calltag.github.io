/**
 * app.js - Entry Point Portal Web CallTag Indonesia
 */

import {
  getJSON,
  getValue,
  onClick,
  getElement,
} from "./lib/croot.js";
import { getApiBaseUrl, shouldProbeLiveApi } from "./lib/apiConfig.js";
import { initReleaseDownloader } from "./modules/releaseDownloader.js";
import { initPhoneLookupModule, executePhoneLookup } from "./modules/phoneLookup.js";
import { initPublicStatsModule } from "./modules/publicStats.js";
import { initEmergencyDirectoryModule } from "./modules/emergencyDirectory.js";
import { initOfficialChannelsModule } from "./modules/officialChannels.js";

export { getApiBaseUrl, shouldProbeLiveApi };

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

  const res = await getJSON(`${baseUrl}/health`, { timeoutMs: 2200 });
  if (res.ok) {
    statusEl.dataset.state = "done";
    statusEl.textContent = "API Aktif";
  } else {
    statusEl.dataset.state = "open";
    statusEl.textContent = "Mode data lokal";
  }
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
  initInteractiveSwitches();
  initNavScrollSpy();
  checkBackendHealth();

  initReleaseDownloader();
  initPhoneLookupModule(getApiBaseUrl);
  initPublicStatsModule(getApiBaseUrl);
  initEmergencyDirectoryModule(getApiBaseUrl);
  initOfficialChannelsModule(getApiBaseUrl);
});
