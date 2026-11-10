/**
 * phoneLookup.js - Modul Cek Nomor & #Tag Komunitas
 * Memanggil GET /api/v1/phones/{e164}, GET /api/v1/phones/{e164}/reports, dan POST /api/v1/reports
 * melalui croot.js dengan fallback otomatis ke data komunitas lokal.
 */

import {
  getJSON,
  postJSON,
  getValue,
  setValue,
  setInner,
  setText,
  onClick,
  onInput,
  show,
  hide,
  escapeHTML,
  getElement,
} from "../lib/croot.js";
import { normalizeToE164, REPUTATION_META, SCAM_CATEGORIES } from "../utils/phone.js";
import { FALLBACK_PHONES } from "../data/fallbackData.js";

function buildUnknownRecord(e164) {
  return {
    found: false,
    phone_e164: e164,
    display_number: e164,
    risk_score: 0,
    reputation_level: "CLEAN",
    primary_category: null,
    top_community_label: "Belum ada data untuk nomor ini",
    tag_votes: [],
    total_reports: 0,
    unique_reporters: 0,
    is_whitelisted_verified: false,
    last_reported_at: null,
    reports: [],
  };
}

function getFriendlyStatusLabel(repLevel, isVerified) {
  if (isVerified) return "Instansi Resmi Terverifikasi";
  switch (repLevel) {
    case "DANGER_SCAM":
      return "Bahaya Penipuan";
    case "SPAM":
      return "Spam Terkonfirmasi";
    case "SUSPICIOUS":
      return "Perlu Waspada";
    default:
      return "Belum ada laporan signifikan";
  }
}

function getFriendlyMethod(method) {
  switch (String(method || "").toUpperCase()) {
    case "WHATSAPP":
    case "WHATSAPP_CALL":
    case "WHATSAPP_CHAT":
      return "WhatsApp";
    case "SMS":
      return "SMS";
    case "BOTH":
      return "Telepon & WA";
    default:
      return "Telepon Seluler";
  }
}

function markActiveSampleRow(e164) {
  document.querySelectorAll("[data-sample-phone]").forEach((row) => {
    const rowE164 = normalizeToE164(row.getAttribute("data-sample-phone"));
    row.classList.toggle("is-on", rowE164 === e164);
  });
}

function renderLookupResult(phoneData, reportsList, sourceMode) {
  const repLevel = phoneData.reputation_level || "CLEAN";
  const isUnknown = phoneData.found === false;
  const repMeta = isUnknown
    ? { tierClass: "tier-neutral", actionRecommendation: "Data belum tersedia. Tetap waspada; tidak ada laporan bukan jaminan nomor aman." }
    : REPUTATION_META[repLevel] || REPUTATION_META.CLEAN;
  const riskScore =
    typeof phoneData.risk_score === "number"
      ? Math.round(phoneData.risk_score)
      : typeof phoneData.spam_score === "number"
        ? Math.round(phoneData.spam_score)
        : 0;

  const categoryCode = phoneData.primary_category || null;
  const categoryInfo =
    categoryCode && SCAM_CATEGORIES[categoryCode] ? SCAM_CATEGORIES[categoryCode] : null;
  const topLabel = phoneData.top_community_label || "Nomor Belum Dikenal";
  const uniqueReporters = phoneData.unique_reporters ?? 0;
  const totalReports = phoneData.total_reports ?? 0;
  const isVerified = Boolean(phoneData.is_whitelisted_verified);
  const statusTitle = isUnknown ? "Belum ada data" : getFriendlyStatusLabel(repLevel, isVerified);

  const rawTags = Array.isArray(phoneData.tags)
    ? phoneData.tags
    : Array.isArray(phoneData.tag_votes)
      ? phoneData.tag_votes
      : [];

  const tagChipsHtml =
    rawTags.length > 0
      ? rawTags
          .slice(0, 2)
          .map(
            (t) =>
              `<span class="ct-tag"><span>#${escapeHTML(
                t.tag || t.label
              )}</span><b class="ct-mono">${Number(t.count || 1)}</b></span>`
          )
          .join("")
      : `<span class="ct-tag ct-tag--muted"><span>#BelumAdaTagKomunitas</span></span>`;

  const reports = Array.isArray(reportsList) ? reportsList : [];
  const reportsHtml =
    reports.length > 0
      ? reports
          .slice(0, 1)
          .map((r) => {
            const catCode = r.category_code || "TELEMARKETING";
            const catTitle = SCAM_CATEGORIES[catCode]
              ? SCAM_CATEGORIES[catCode].shortName
              : catCode;
            const customTag = r.custom_tag || r.tag_name || "Laporan Warga";
            const method = getFriendlyMethod(r.call_type || r.incident_method);
            const dateStr = r.created_at ? String(r.created_at).slice(0, 10) : "Terbaru";
            return `
              <li class="ct-report-item">
                <div class="ct-report-head">
                  <strong>#${escapeHTML(customTag)}</strong>
                  <span class="ct-meta">${escapeHTML(catTitle)} &middot; ${escapeHTML(method)} &middot; ${escapeHTML(dateStr)}</span>
                </div>
                <div class="ct-report-body">${escapeHTML(
                  r.comment || "Dilaporkan oleh anggota komunitas CallTag."
                )}</div>
              </li>
            `;
          })
          .join("")
      : `<li class="ct-report-empty">Belum ada catatan tertulis dari warga untuk nomor ini.</li>`;

  const html = `
    <div class="ct-detail ${repMeta.tierClass}">
      <div class="ct-detail__bar">
        <span class="ct-badge ${repMeta.tierClass}">${escapeHTML(statusTitle)}</span>
        <span class="ct-meta ct-mono">${
          sourceMode === "LIVE_API" ? "API langsung" : "Data contoh lokal"
        }</span>
      </div>

      <div class="ct-detail__main">
        <div class="ct-caller">
          <div class="ct-caller__title">${escapeHTML(topLabel)}</div>
          <div class="ct-caller__sub">
            <span class="ct-mono">${escapeHTML(phoneData.phone_e164)}</span>
            <span>&middot;</span>
            <span>${
              categoryInfo
                ? escapeHTML(categoryInfo.shortName)
                : "Kategori belum tersedia"
            }</span>
          </div>
        </div>

        <dl class="ct-metrics">
          <div>
            <dt>Skor risiko</dt>
            <dd class="ct-mono">${isUnknown ? "—" : riskScore}/100</dd>
          </div>
          <div>
            <dt>Pelapor</dt>
            <dd class="ct-mono">${uniqueReporters} warga</dd>
          </div>
          <div>
            <dt>Laporan</dt>
            <dd class="ct-mono">${totalReports} catatan</dd>
          </div>
        </dl>

        <div class="ct-advice">${escapeHTML(repMeta.actionRecommendation)}</div>

        <div class="ct-group">
          <div class="ct-label">Tag identitas dari warga</div>
          <div class="ct-tags">${tagChipsHtml}</div>
        </div>

        <div class="ct-group">
          <div class="ct-label">Catatan laporan terbaru</div>
          <ul class="ct-reports">${reportsHtml}</ul>
        </div>
      </div>
    </div>
  `;

  setInner("lookup-result-container", html);
  setValue("report-phone-input", phoneData.phone_e164);
  markActiveSampleRow(phoneData.phone_e164);
}

export async function executePhoneLookup(rawPhoneInput, getApiBaseUrl) {
  const e164 = normalizeToE164(rawPhoneInput);
  if (!e164 || e164.length < 3) {
    setInner(
      "lookup-result-container",
      `<div class="ct-notice tier-suspicious">Masukkan nomor telepon Indonesia yang valid seperti <span class="ct-mono">081299887766</span>.</div>`
    );
    return;
  }

  setText("normalized-e164-preview", e164);
  setInner(
    "lookup-result-container",
    `<div class="ct-notice">Memeriksa reputasi nomor <span class="ct-mono">${escapeHTML(e164)}</span>...</div>`
  );

  const shouldFetch =
    Boolean(localStorage.getItem("calltag_api_base_url")) ||
    window.location.hostname === "localhost";
  if (!shouldFetch) {
    const localRecord = FALLBACK_PHONES[e164] || buildUnknownRecord(e164);
    renderLookupResult(localRecord, localRecord.reports || [], "FALLBACK");
    return;
  }

  const baseUrl = getApiBaseUrl();
  const phoneUrl = `${baseUrl}/api/v1/phones/${encodeURIComponent(e164)}`;
  const reportsUrl = `${baseUrl}/api/v1/phones/${encodeURIComponent(e164)}/reports?limit=5`;

  const [phoneRes, reportsRes] = await Promise.all([
    getJSON(phoneUrl, { timeoutMs: 2500 }),
    getJSON(reportsUrl, { timeoutMs: 2500 }),
  ]);

  if (phoneRes.ok && phoneRes.data && (phoneRes.data.data || phoneRes.data.phone_e164)) {
    const phoneObj = phoneRes.data.data || phoneRes.data;
    const reportsPayload =
      reportsRes.ok && reportsRes.data
        ? reportsRes.data.data?.reports || reportsRes.data.reports || phoneObj.recent_reports || []
        : phoneObj.recent_reports || [];
    renderLookupResult(phoneObj, reportsPayload, "LIVE_API");
    return;
  }

  const fallbackRecord = FALLBACK_PHONES[e164] || buildUnknownRecord(e164);
  renderLookupResult(fallbackRecord, fallbackRecord.reports || [], "FALLBACK");
}

export function initPhoneLookupModule(getApiBaseUrl) {
  const searchInput = getElement("lookup-phone-input");
  if (searchInput) {
    onInput("lookup-phone-input", (e) => {
      const normalized = normalizeToE164(e.target.value);
      setText("normalized-e164-preview", normalized || "+62");
    });
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        executePhoneLookup(getValue("lookup-phone-input"), getApiBaseUrl);
      }
    });
  }

  onClick("btn-run-lookup", () => {
    executePhoneLookup(getValue("lookup-phone-input"), getApiBaseUrl);
  });

  document.querySelectorAll("[data-sample-phone]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sample = btn.getAttribute("data-sample-phone");
      setValue("lookup-phone-input", sample);
      setText("normalized-e164-preview", normalizeToE164(sample));
      executePhoneLookup(sample, getApiBaseUrl);
    });
  });

  onClick("btn-toggle-quick-report", () => {
    const panel = getElement("quick-report-panel");
    if (!panel) return;
    if (panel.hidden) {
      show("quick-report-panel");
    } else {
      hide("quick-report-panel");
    }
  });

  onClick("btn-submit-quick-report", async (e) => {
    e.preventDefault();
    const submitButton = getElement("btn-submit-quick-report");
    if (submitButton?.disabled) return;
    const rawPhone = getValue("report-phone-input") || getValue("lookup-phone-input");
    const e164 = normalizeToE164(rawPhone);
    const categoryCode = getValue("report-category-select") || "PINJOL_DC";
    const customTag = getValue("report-custom-tag").trim();
    const incidentMethod = getValue("report-method-select") || "CALL";
    const comment = getValue("report-comment-input").trim();

    if (!e164 || !customTag) {
      setInner(
        "quick-report-feedback",
        `<div class="ct-notice tier-suspicious">Isi nomor telepon dan tag identitas penelepon terlebih dahulu.</div>`
      );
      return;
    }

    setInner(
      "quick-report-feedback",
      `<div class="ct-notice">Menyimpan tag dan laporan komunitas...</div>`
    );

    const payload = {
      phone: e164,
      phone_number: e164,
      category_code: categoryCode,
      custom_tag: customTag,
      call_type: incidentMethod,
      incident_method: incidentMethod,
      comment: comment || `Dilaporkan melalui portal web CallTag (${categoryCode}).`,
    };

    const baseUrl = getApiBaseUrl();
    if (submitButton) submitButton.disabled = true;
    const res = await postJSON(`${baseUrl}/api/v1/reports`, payload);
    if (submitButton) submitButton.disabled = false;

    if (res.ok && res.data?.success === true && res.data.data?.report_id) {
      setInner(
        "quick-report-feedback",
        `<div class="ct-notice tier-clean">Laporan tag untuk nomor <span class="ct-mono">${escapeHTML(
          e164
        )}</span> berhasil disimpan.</div>`
      );
      await executePhoneLookup(e164, getApiBaseUrl);
    } else {
      setInner(
        "quick-report-feedback",
        `<div class="ct-notice tier-suspicious">Laporan belum terkirim. Periksa koneksi dan server, lalu coba kembali. Isian Anda tetap tersedia.</div>`
      );
    }
  });

  setInner(
    "lookup-result-container",
    `<div class="ct-notice tier-neutral"><strong>Kenali nomor sebelum merespons.</strong><p>Masukkan nomor telepon untuk memeriksa laporan komunitas. Hasil akan muncul di sini.</p></div>`
  );
}
