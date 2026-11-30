/**
 * officialChannels.js - Modul Pusat Panduan Pengaduan Resmi Negara
 */

import { getJSON, setText, escapeHTML } from "../lib/croot.js";
import { buildWhatsAppUrl } from "../utils/phone.js";
import { FALLBACK_OFFICIAL_CHANNELS } from "../data/fallbackData.js";

function sanitizeNoBang(str) {
  return String(str || "").replace(/!/g, "");
}

function safeHttpsUrl(raw, fallback = "") {
  try {
    const parsed = new URL(String(raw || "").trim());
    if (parsed.protocol === "https:") return parsed.href;
  } catch (_) {
    // Abaikan skema URL selain https
  }
  return fallback;
}

function safeTelDigits(raw) {
  const cleaned = String(raw || "").replace(/[^0-9+]/g, "");
  return cleaned.length >= 3 ? cleaned : "";
}

function renderOfficialChannels(channelsList, sourceMode) {
  const list =
    Array.isArray(channelsList) && channelsList.length > 0
      ? channelsList
      : FALLBACK_OFFICIAL_CHANNELS;

  setText(
    "official-channels-source-badge",
    sourceMode === "LIVE_API" ? "5 kanal aktif" : "5 instansi resmi"
  );

  list.slice(0, 5).forEach((ch, idx) => {
    const agencyName = sanitizeNoBang(ch.agency_name || ch.title || "Kanal Pengaduan Resmi");
    const serviceTitle = sanitizeNoBang(ch.service_title || ch.authority_name || "");
    const scopeDesc = sanitizeNoBang(ch.scope_description || ch.description || "");
    const links = ch.action_links || {};
    const websiteUrl = safeHttpsUrl(
      ch.website_url || links.website_url,
      "https://aduannomor.id"
    );
    const hotlinePhone = safeTelDigits(ch.hotline_phone || links.phone_dial);
    const rawWa = ch.whatsapp_number || links.whatsapp_url || null;

    const waUrl = rawWa
      ? /^https?:\/\//i.test(String(rawWa).trim())
        ? safeHttpsUrl(rawWa, "")
        : /^[0-9+\s()-]{6,}$/.test(String(rawWa).trim())
          ? safeHttpsUrl(
              buildWhatsAppUrl(
                rawWa,
                `Halo ${agencyName}, saya ingin melaporkan tindak penipuan telepon beserta buktinya.`
              ),
              ""
            )
          : ""
      : "";
    const secondaryUrl = safeHttpsUrl(ch.secondary_url, "");

    const panelEl = document.querySelector(`[data-channel-panel="${idx}"]`);
    if (panelEl) {
      const descEl = panelEl.querySelector("[data-ch-desc]");
      const linkEl = panelEl.querySelector("[data-ch-link]");
      if (descEl) descEl.textContent = scopeDesc;
      if (linkEl) {
        linkEl.href = websiteUrl;
      }
    }

    const screenEl = document.querySelector(`[data-channel-screen="${idx}"]`);
    if (screenEl) {
      const shortTitle = agencyName.split("(")[0].split("/")[0].trim();
      const checklist = Array.isArray(ch.required_evidence_checklist)
        ? ch.required_evidence_checklist
        : [];
      const checklistHtml = checklist
        .slice(0, 3)
        .map(
          (item) => `
            <li class="ui-check">
              <span class="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5"/></svg></span>
              <span class="ui-check__label">${escapeHTML(sanitizeNoBang(item))}</span>
            </li>
          `
        )
        .join("");

      const actionsHtml = [
        hotlinePhone
          ? `<a href="tel:${escapeHTML(hotlinePhone)}" class="ct-mini-btn ct-mono">Telp ${escapeHTML(hotlinePhone)}</a>`
          : "",
        waUrl
          ? `<a href="${escapeHTML(waUrl)}" target="_blank" rel="noopener" class="ct-mini-btn ct-mini-btn--ghost">WhatsApp</a>`
          : "",
        secondaryUrl
          ? `<a href="${escapeHTML(secondaryUrl)}" target="_blank" rel="noopener" class="ct-mini-btn ct-mini-btn--ghost">CekRekening</a>`
          : "",
      ]
        .filter(Boolean)
        .join("");

      screenEl.innerHTML = `
        <div class="ui-checks__head">
          <div class="ui-title">${escapeHTML(shortTitle)}</div>
          <span class="ui-spacer"></span>
          <div class="ui-meta">${checklist.length} bukti</div>
        </div>
        <div class="ct-ch-sub">${escapeHTML(serviceTitle)}</div>
        <ul class="ui-checks__list">
          ${checklistHtml}
        </ul>
        <div class="ct-ch-actions">
          ${actionsHtml}
        </div>
      `;
    }
  });
}

export async function initOfficialChannelsModule(getApiBaseUrl, force = false) {
  renderOfficialChannels(FALLBACK_OFFICIAL_CHANNELS, "FALLBACK");

  const shouldFetch =
    force ||
    Boolean(localStorage.getItem("calltag_api_base_url")) ||
    window.location.hostname === "localhost";
  if (!shouldFetch) return;

  const baseUrl = getApiBaseUrl();
  const res = await getJSON(`${baseUrl}/api/v1/official-channels`, { timeoutMs: 3000 });

  if (res.ok && res.data) {
    const channels = res.data.data || res.data.channels || res.data;
    if (Array.isArray(channels) && channels.length > 0) {
      renderOfficialChannels(channels, "LIVE_API");
    }
  }
}
