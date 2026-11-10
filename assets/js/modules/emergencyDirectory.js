/**
 * emergencyDirectory.js - Direktori Panggilan Darurat Nasional & Posko Daerah
 */

import {
  getJSON,
  setInner,
  setText,
  getValue,
  onInput,
  onChange,
  escapeHTML,
  getElement,
} from "../lib/croot.js";
import { CAPABILITY_LABELS, buildWhatsAppUrl } from "../utils/phone.js";
import { FALLBACK_NATIONAL_EMERGENCY, FALLBACK_LOCAL_EMERGENCY } from "../data/fallbackData.js";

let allLocalUnits = [...FALLBACK_LOCAL_EMERGENCY];
let activeCategoryFilter = "ALL";

function normalizeUnitRecord(u) {
  const contacts = u.contacts || {};
  const phones = Array.isArray(contacts.phone_numbers) ? contacts.phone_numbers : [];
  const rawCategory = u.category || u.agency_type || "DAMKAR";
  const normalizedCat = rawCategory === "AMBULANS_RS" ? "MEDIS_RS" : rawCategory;

  return {
    unit_id: u.unit_id || u.code || u.id || "",
    name: u.name || "",
    category: normalizedCat,
    scope: u.scope || "LOCAL",
    province: u.province || "",
    city: u.city || u.city_regency || "",
    phone_primary: u.phone_primary || contacts.short_code || phones[0] || "112",
    phone_secondary: u.phone_secondary || phones[1] || contacts.short_code || "112",
    whatsapp_number: u.whatsapp_number || contacts.whatsapp_number || null,
    whatsapp_template: contacts.whatsapp_template || null,
    address: u.address || "Siaga 24 Jam",
    capabilities: Array.isArray(u.capabilities) ? u.capabilities : [],
    is_24_hours: u.is_24_hours !== false,
  };
}

const SHORT_HOTLINE_NAMES = {
  "112": "Darurat Terpadu 112",
  "110": "Kepolisian RI",
  "113": "Pemadam Kebakaran",
  "119": "Ambulans PSC 119",
  "115": "BASARNAS",
  "123": "Gangguan PLN",
  "14080": "Jasa Marga Tol",
};

function renderNationalHotlines(units) {
  const rawList = Array.isArray(units) && units.length > 0 ? units : FALLBACK_NATIONAL_EMERGENCY;
  const list = rawList.map(normalizeUnitRecord);

  const html = list
    .map((unit) => {
      const code = unit.phone_primary || "112";
      const displayCode = code === "119" && unit.phone_secondary === "118" ? "118/119" : code;
      const isCritical = code === "112" || code === "113" || code === "119";
      const shortName = SHORT_HOTLINE_NAMES[code] || unit.name.split("(")[0].trim();

      return `
        <li class="ct-hotline-row ${isCritical ? "is-critical" : ""}">
          <a href="tel:${escapeHTML(code)}" class="ct-hotline-link">
            <span class="ct-hotline-code ct-mono">${escapeHTML(displayCode)}</span>
            <span class="ct-hotline-info">
              <strong>${escapeHTML(shortName)}</strong>
            </span>
            <span class="ct-hotline-act">Hubungi</span>
          </a>
        </li>
      `;
    })
    .join("");

  setInner("national-emergency-grid", html);
}

function populateProvinceOptions(units) {
  const selectEl = getElement("emergency-province-select");
  if (!selectEl) return;

  const provinces = Array.from(
    new Set(
      units
        .map((u) => u.province)
        .filter((p) => typeof p === "string" && p.trim().length > 0)
    )
  ).sort((a, b) => a.localeCompare(b, "id"));

  const currentVal = selectEl.value || "ALL";
  const optionsHtml = [
    `<option value="ALL">Semua provinsi (${provinces.length})</option>`,
    ...provinces.map(
      (prov) => `<option value="${escapeHTML(prov)}">${escapeHTML(prov)}</option>`
    ),
  ].join("");

  selectEl.innerHTML = optionsHtml;
  if (provinces.includes(currentVal) || currentVal === "ALL") {
    selectEl.value = currentVal;
  }
}

function getCategoryLabel(cat) {
  switch (cat) {
    case "DAMKAR":
      return "Damkar";
    case "POLISI":
      return "Polisi";
    case "MEDIS_RS":
      return "RS & IGD";
    case "SAR":
      return "SAR";
    default:
      return cat || "Posko";
  }
}

function renderLocalEmergencyCards() {
  const provinceFilter = getValue("emergency-province-select") || "ALL";
  const searchQuery = (getValue("emergency-city-search") || "").trim().toLowerCase();

  const filtered = allLocalUnits.filter((u) => {
    const matchProv =
      provinceFilter === "ALL" ||
      (u.province && u.province.toLowerCase() === provinceFilter.toLowerCase());
    const matchCat =
      activeCategoryFilter === "ALL" ||
      (u.category && u.category.toUpperCase() === activeCategoryFilter);
    const haystack = `${u.name || ""} ${u.city || ""} ${u.province || ""} ${u.address || ""} ${(u.capabilities || []).join(" ")}`.toLowerCase();
    const matchQuery = !searchQuery || haystack.includes(searchQuery);
    return matchProv && matchCat && matchQuery;
  });

  setText("local-emergency-count", `${filtered.length} posko`);

  if (filtered.length === 0) {
    setInner(
      "local-emergency-grid",
      `<li class="ct-report-empty">Posko daerah belum ditemukan untuk kata kunci tersebut. Gunakan nomor nasional 112 atau 113 di panel kiri.</li>`
    );
    return;
  }

  const cardsHtml = filtered
    .map((unit) => {
      const cleanName = String(unit.name || "").split("(")[0].trim();
      const waMessage = `Halo Petugas ${cleanName} (${unit.city || ""}), saya membutuhkan bantuan darurat di lokasi: `;
      const waUrl = unit.whatsapp_number
        ? buildWhatsAppUrl(unit.whatsapp_number, waMessage)
        : null;

      return `
        <li class="ct-unit-row">
          <div class="ct-unit-main">
            <div class="ct-unit-top">
              <span class="ct-badge tier-clean">${escapeHTML(getCategoryLabel(unit.category))}</span>
              <span class="ct-meta">${escapeHTML(unit.city || "")}</span>
            </div>
            <strong class="ct-unit-name">${escapeHTML(cleanName)}</strong>
            <span class="ct-unit-addr">${escapeHTML(unit.address || "Siaga 24 Jam")}</span>
          </div>
          <div class="ct-unit-actions">
            <a href="tel:${escapeHTML(unit.phone_primary || "112")}" class="ct-mini-btn ct-mono">
              Telp ${escapeHTML(unit.phone_primary || "112")}
            </a>
            ${
              waUrl
                ? `<a href="${escapeHTML(waUrl)}" target="_blank" rel="noopener" class="ct-mini-btn ct-mini-btn--ghost">
                     WA Posko
                   </a>`
                : `<a href="tel:${escapeHTML(unit.phone_secondary || "112")}" class="ct-mini-btn ct-mini-btn--ghost ct-mono">
                     Jalur ${escapeHTML(unit.phone_secondary || "112")}
                   </a>`
            }
          </div>
        </li>
      `;
    })
    .join("");

  setInner("local-emergency-grid", cardsHtml);
}

export async function initEmergencyDirectoryModule(getApiBaseUrl, force = false) {
  const baseUrl = getApiBaseUrl();

  renderNationalHotlines(FALLBACK_NATIONAL_EMERGENCY);
  populateProvinceOptions(allLocalUnits);
  renderLocalEmergencyCards();

  onChange("emergency-province-select", () => renderLocalEmergencyCards());
  onInput("emergency-city-search", () => renderLocalEmergencyCards());

  document.querySelectorAll("[data-emergency-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("[data-emergency-cat]")
        .forEach((b) => b.classList.remove("is-on"));
      btn.classList.add("is-on");
      activeCategoryFilter = btn.getAttribute("data-emergency-cat") || "ALL";
      renderLocalEmergencyCards();
    });
  });

  const shouldFetch =
    force ||
    Boolean(localStorage.getItem("calltag_api_base_url")) ||
    window.location.hostname === "localhost";
  if (!shouldFetch) {
    setText("emergency-source-badge", "Direktori lokal");
    return;
  }

  const [natRes, locRes] = await Promise.all([
    getJSON(`${baseUrl}/api/v1/emergency/national`, { timeoutMs: 3000 }),
    getJSON(`${baseUrl}/api/v1/emergency/local`, { timeoutMs: 3000 }),
  ]);

  if (natRes.ok && natRes.data) {
    const payload = natRes.data.data || natRes.data;
    const natList = payload.national_numbers || payload.national || payload;
    if (Array.isArray(natList) && natList.length > 0) {
      renderNationalHotlines(natList);
    }
  }

  if (locRes.ok && locRes.data) {
    const payload = locRes.data.data || locRes.data;
    const locList = payload.local_directory || payload.local || payload;
    if (Array.isArray(locList) && locList.length > 0) {
      allLocalUnits = locList.map(normalizeUnitRecord);
      populateProvinceOptions(allLocalUnits);
      renderLocalEmergencyCards();
      setText("emergency-source-badge", "API Aktif");
      return;
    }
  }

  setText("emergency-source-badge", "Direktori lokal");
}
