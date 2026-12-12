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
  const motionOff = document.documentElement?.dataset?.motion === "off";
  const topY =
    sectionId === "top"
      ? 0
      : Math.max(
          0,
          Math.min(
            target.getBoundingClientRect().top + window.scrollY,
            document.documentElement.scrollHeight - window.innerHeight
          )
        );

  if (activeScrollCancel) {
    activeScrollCancel();
    activeScrollCancel = null;
  }

  if (prefersReduced || motionOff || typeof window.requestAnimationFrame !== "function") {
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

  const duration = Math.min(1050, Math.max(550, Math.abs(delta) * 0.34));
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

  const scrollInstant = (y) => {
    try {
      window.scrollTo({ top: y, left: 0, behavior: "instant" });
    } catch {
      window.scrollTo(0, y);
    }
  };

  activeScrollCancel = cleanup;
  window.addEventListener("wheel", stopOnUserInput, { passive: true });
  window.addEventListener("touchstart", stopOnUserInput, { passive: true });
  window.addEventListener("keydown", stopOnUserInput);

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const step = (now) => {
    const elapsed = Math.max(0, now - startTime);
    const progress = Math.min(1, elapsed / duration);
    scrollInstant(startY + delta * easeOutCubic(progress));
    if (progress < 1) {
      rafId = requestAnimationFrame(step);
    } else {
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

    if (event.detail > 0 && typeof link.blur === "function") {
      link.blur();
    }

    if (window.history?.pushState && window.location.hash !== href) {
      window.history.pushState(null, "", href);
    }
    smoothScrollToElement(target, sectionId);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initInteractiveSwitches();
  initNavScrollSpy();
  initSmoothAnchorScroll();
  checkBackendHealth();

  initReleaseDownloader();
  initPhoneLookupModule(getApiBaseUrl);
  initPublicStatsModule(getApiBaseUrl);
  initEmergencyDirectoryModule(getApiBaseUrl);
  initOfficialChannelsModule(getApiBaseUrl);
});
