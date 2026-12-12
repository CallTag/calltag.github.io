/**
 * phoneLookup.js - Modul Cek Nomor Jujur, Konteks HLR/PSTN/Negara, & Sanggahan Guest (OD-10)
 * Memanggil GET /api/v1/phones/{e164}, GET /api/v1/phones/{e164}/reports,
 * POST /api/v1/disputes, dan GET /api/v1/disputes/{id}.
 * Pelaporan #Tag baru dinonaktifkan di web dan diarahkan ke aplikasi Android berautentikasi.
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
import { shouldProbeLiveApi } from "../lib/apiConfig.js";
import {
  detectCarrierContext,
  normalizeToE164,
  REPUTATION_META,
  SCAM_CATEGORIES,
} from "../utils/phone.js";
import { FALLBACK_PHONES } from "../data/fallbackData.js";

function buildUnknownRecord(e164) {
  return {
    found: false,
    phone_e164: e164,
    display_number: e164,
    carrier: detectCarrierContext(e164),
    risk_score: 0,
    reputation_level: null,
    primary_category: null,
    top_community_label: "Belum ada data untuk nomor ini",
    tags: [],
    tag_votes: [],
    total_reports: 0,
    unique_reporters: 0,
    is_whitelisted_verified: false,
    last_reported_at: null,
    reports: [],
  };
}

function getFriendlyStatusLabel(repLevel, isVerified, pendingDangerReview, moderatorConfirmedDanger) {
  if (isVerified) return "Instansi Resmi Terverifikasi";
  switch (repLevel) {
    case "DANGER_SCAM":
      return moderatorConfirmedDanger ? "Risiko Dikonfirmasi Moderator" : "Bahaya Penipuan";
    case "SPAM":
      return pendingDangerReview ? "Dilaporkan, Belum Terverifikasi" : "Spam Terkonfirmasi";
    case "SUSPICIOUS":
      return "Perlu Waspada";
    default:
      return "Belum ada laporan signifikan";
  }
}

function getFriendlyVerifiedLabel(rawLabel) {
  switch (String(rawLabel || "").toUpperCase()) {
    case "OFFICIAL":
      return "Instansi Resmi";
    case "BUSINESS":
      return "Bisnis Resmi";
    case "PUBLIC_SERVICE":
      return "Layanan Publik";
    case "CAMPUS":
      return "Layanan Kampus";
    default:
      return rawLabel ? String(rawLabel) : "Resmi";
  }
}

export function openAppDownloadDialog(e164) {
  const phoneEl = getElement("app-dialog-phone");
  if (phoneEl) {
    phoneEl.textContent = e164 || "nomor ini";
  }
  const dlg = getElement("app-download-dialog");
  if (dlg && typeof dlg.showModal === "function" && !dlg.open) {
    dlg.classList?.remove?.("is-closing");
    if (dlg.dataset) delete dlg.dataset.closing;
    dlg.showModal();
  }
}

export function closeAppDownloadDialog(dlg) {
  if (!dlg || typeof dlg.close !== "function" || !dlg.open) return;
  const canAnimate =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    typeof document !== "undefined" &&
    document.documentElement?.dataset?.motion !== "off" &&
    dlg.classList &&
    typeof dlg.classList.add === "function";

  if (!canAnimate) {
    dlg.close();
    return;
  }
  if (dlg.dataset?.closing === "1") return;
  if (dlg.dataset) dlg.dataset.closing = "1";
  dlg.classList.add("is-closing");
  window.setTimeout(() => {
    dlg.classList.remove("is-closing");
    if (dlg.dataset) delete dlg.dataset.closing;
    if (dlg.open) dlg.close();
  }, 200);
}

function isInsecureApiOnHttps(baseUrl) {
  const pageProto = typeof window !== "undefined" && window.location ? window.location.protocol : "";
  if (pageProto !== "https:") return false;
  return !/^https:\/\//i.test(String(baseUrl || "").trim());
}

function getFriendlyMethod(method, categoryCode) {
  if (String(categoryCode || "").toUpperCase() === "INFO_TAG" && !method) {
    return "Catatan Komunitas";
  }
  switch (String(method || "").toUpperCase()) {
    case "WHATSAPP_CALL":
      return "Panggilan WhatsApp";
    case "WHATSAPP_CHAT":
    case "WHATSAPP":
      return "Pesan WhatsApp";
    case "SMS":
      return "SMS";
    case "BOTH":
      return "Telepon & WA";
    default:
      return "Telepon Seluler";
  }
}

function formatShortDate(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(iso).slice(0, 10);
  }
}

function safeHttpsUrl(raw) {
  const s = String(raw || "").trim();
  return /^https:\/\/[^\s]+$/i.test(s) ? s : "";
}

function markActiveSampleRow(e164) {
  document.querySelectorAll("[data-sample-phone]").forEach((row) => {
    const rowE164 = normalizeToE164(row.getAttribute("data-sample-phone"));
    row.classList.toggle("is-on", rowE164 === e164);
  });
}

function renderLookupResult(phoneData, reportsList, sourceMode) {
  const isUnknown = phoneData.found === false;
  const isVerified = Boolean(phoneData.is_whitelisted_verified);
  const repLevel = phoneData.reputation_level || "CLEAN";
  const repMeta = isUnknown
    ? {
        tierClass: "tier-neutral",
        actionRecommendation:
          "Data belum tersedia. Tetap waspada; tidak ada laporan bukan jaminan nomor aman.",
      }
    : REPUTATION_META[repLevel] || REPUTATION_META.CLEAN;

  const riskScore =
    typeof phoneData.risk_score === "number"
      ? Math.round(phoneData.risk_score)
      : typeof phoneData.spam_score === "number"
        ? Math.round(phoneData.spam_score)
        : 0;

  const carrierText = phoneData.carrier || detectCarrierContext(phoneData.phone_e164);
  const categoryCode = phoneData.primary_category || null;
  const categoryInfo =
    categoryCode && SCAM_CATEGORIES[categoryCode] ? SCAM_CATEGORIES[categoryCode] : null;
  const topLabel = phoneData.top_community_label || "Belum ada data untuk nomor ini";
  const uniqueReporters = phoneData.unique_reporters ?? 0;
  const totalReports = phoneData.total_reports ?? 0;
  const pendingDangerReview = Boolean(phoneData.pending_danger_review);
  const moderatorConfirmedDanger = Boolean(phoneData.moderator_confirmed_danger);
  const statusTitle = isUnknown
    ? "Belum ada data"
    : getFriendlyStatusLabel(repLevel, isVerified, pendingDangerReview, moderatorConfirmedDanger);

  const rawTags = Array.isArray(phoneData.tags)
    ? phoneData.tags
    : Array.isArray(phoneData.tag_votes)
      ? phoneData.tag_votes
      : [];

  const tagChipsHtml =
    rawTags.length > 0
      ? rawTags
          .slice(0, 12)
          .map(
            (t) =>
              `<span class="ct-tag"><span>#${escapeHTML(
                t.tag || t.label
              )}</span><b class="ct-mono">${Number(t.count || 1)}</b></span>`
          )
          .join("")
      : `<span class="ct-tag ct-tag--muted"><span>#BelumAdaTagKomunitas</span></span>`;

  const verifiedSrc = safeHttpsUrl(phoneData.verified_source_url);
  const verifiedDate = formatShortDate(phoneData.verified_at);
  const confirmedDate = formatShortDate(phoneData.moderator_confirmed_at);
  const moderationMetaHtml =
    !isVerified && repLevel === "DANGER_SCAM" && moderatorConfirmedDanger
      ? `<div class="ct-verified-meta"><strong>Dikonfirmasi moderator</strong>${
          confirmedDate ? `<span> · ${escapeHTML(confirmedDate)}</span>` : ""
        }</div>`
      : !isVerified && repLevel === "SPAM" && pendingDangerReview
        ? `<div class="ct-verified-meta"><span>Menunggu tinjauan moderator sebelum klasifikasi bahaya tinggi.</span></div>`
        : "";
  const verifiedMetaHtml = isVerified
    ? `<div class="ct-verified-meta">
         <strong>Terverifikasi (${escapeHTML(getFriendlyVerifiedLabel(phoneData.verified_label))})</strong>
         ${verifiedDate ? `<span> · Diperiksa ${escapeHTML(verifiedDate)}</span>` : ""}
         ${
           verifiedSrc
             ? ` · <a href="${escapeHTML(verifiedSrc)}" target="_blank" rel="noopener">Sumber resmi</a>`
             : ""
         }
       </div>`
    : moderationMetaHtml;

  const reports = Array.isArray(reportsList) ? reportsList : [];
  const reportsHtml =
    reports.length > 0
      ? reports
          .slice(0, 3)
          .map((r) => {
            const catCode = r.category_code || "TELEMARKETING";
            const catTitle = SCAM_CATEGORIES[catCode]
              ? SCAM_CATEGORIES[catCode].shortName
              : catCode;
            const customTag = r.custom_tag || r.tag_name || "Tag Komunitas";
            const method = getFriendlyMethod(r.call_type || r.incident_method, catCode);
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
            <span>${escapeHTML(carrierText)}</span>
            <span>&middot;</span>
            <span>${
              categoryInfo
                ? escapeHTML(categoryInfo.shortName)
                : isVerified
                  ? "Nomor resmi terkurasi"
                  : "Kategori belum tersedia"
            }</span>
          </div>
          ${verifiedMetaHtml}
        </div>

        <dl class="ct-metrics">
          <div>
            <dt>Skor risiko</dt>
            <dd class="ct-mono">${isUnknown ? "—" : `${riskScore}/100`}</dd>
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

        <div class="ct-app-callout">
          <span>Variasi tag nama dari buku kontak komunitas hanya tersedia di aplikasi Android.</span>
          <button type="button" class="ct-inline-link" data-open-app-dialog>Lihat variasi tag nama di Android</button>
        </div>

        <p class="ct-meta">Kirim #Tag baru lewat <a href="#unduh">aplikasi Android CallTag</a>. Pemilik nomor sah dapat mengajukan <button type="button" class="ct-inline-link" data-open-dispute>sanggahan koreksi</button>.</p>
      </div>
    </div>
  `;

  setInner("lookup-result-container", html);
  setValue("dispute-phone-input", phoneData.phone_e164);
  markActiveSampleRow(phoneData.phone_e164);

  const openAppBtn = document.querySelector("[data-open-app-dialog]");
  if (openAppBtn) {
    openAppBtn.addEventListener("click", () => {
      openAppDownloadDialog(phoneData.phone_e164);
    });
  }

  const openDisputeBtn = document.querySelector("[data-open-dispute]");
  if (openDisputeBtn) {
    openDisputeBtn.addEventListener("click", () => {
      show("dispute-panel");
      setValue("dispute-phone-input", phoneData.phone_e164);
    });
  }
}

function renderAppOnlyLookupGate(e164) {
  const safePhone = escapeHTML(e164 || "+62");
  const html = `
    <div class="ct-detail tier-neutral">
      <div class="ct-detail__bar">
        <span class="ct-badge">Khusus Aplikasi Android</span>
        <span class="ct-meta ct-mono">${safePhone}</span>
      </div>
      <div class="ct-detail__main">
        <div class="ct-caller">
          <div class="ct-caller__title">Cek nomor hanya di aplikasi Android</div>
          <p class="ct-dialog__phone ct-mono" style="margin-top: 8px;">${safePhone}</p>
          <p class="ct-advice" style="margin-top: 10px;">Untuk melihat reputasi spam, variasi tag nama kontak komunitas, Caller ID otomatis, dan blokir panggilan berisiko, pasang aplikasi CallTag di Android.</p>
          <div style="margin-top: 14px;">
            <a class="btn btn--primary" href="#unduh">Unduh APK CallTag</a>
          </div>
          <p class="ct-meta" style="margin-top: 12px;">Pemilik nomor sah tetap dapat mengajukan <button type="button" class="ct-inline-link" data-open-dispute>sanggahan koreksi</button>.</p>
        </div>
      </div>
    </div>
  `;
  setInner("lookup-result-container", html);

  const openDisputeBtn = document.querySelector("[data-open-dispute]");
  if (openDisputeBtn) {
    openDisputeBtn.addEventListener("click", () => {
      show("dispute-panel");
      setValue("dispute-phone-input", e164);
    });
  }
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

  const baseUrl = getApiBaseUrl();
  if (!shouldProbeLiveApi(baseUrl)) {
    const localRecord = FALLBACK_PHONES[e164] || buildUnknownRecord(e164);
    renderLookupResult(localRecord, localRecord.reports || [], "FALLBACK");
    return;
  }

  if (isInsecureApiOnHttps(baseUrl)) {
    const localRecord = FALLBACK_PHONES[e164] || buildUnknownRecord(e164);
    renderLookupResult(localRecord, localRecord.reports || [], "FALLBACK");
    return;
  }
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

function formatDisputeStatusLabel(status) {
  switch (status) {
    case "ACCEPTED":
      return "Disetujui (Reputasi Dikoreksi)";
    case "REJECTED":
      return "Ditolak Moderator";
    case "NEEDS_INFO":
      return "Butuh Informasi Tambahan";
    default:
      return "Dalam Peninjauan (UNDER_REVIEW)";
  }
}

export function initPhoneLookupModule(getApiBaseUrl) {
  const handleManualLookup = () => {
    const raw = getValue("lookup-phone-input");
    const e164 = normalizeToE164(raw);
    if (!e164 || e164.length < 3) {
      setInner(
        "lookup-result-container",
        `<div class="ct-notice tier-suspicious">Masukkan nomor telepon Indonesia yang valid seperti <span class="ct-mono">081299887766</span>.</div>`
      );
      return;
    }
    setText("normalized-e164-preview", e164);
    renderAppOnlyLookupGate(e164);
    openAppDownloadDialog(e164);
  };

  const searchInput = getElement("lookup-phone-input");
  if (searchInput) {
    onInput("lookup-phone-input", (e) => {
      const normalized = normalizeToE164(e.target.value);
      setText("normalized-e164-preview", normalized || "+62");
    });
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleManualLookup();
      }
    });
  }

  onClick("btn-run-lookup", () => {
    handleManualLookup();
  });

  const appDialog = getElement("app-download-dialog");
  const appDialogDownload = getElement("app-dialog-download");
  onClick("app-dialog-close", () => {
    closeAppDownloadDialog(appDialog);
  });
  onClick("app-dialog-download", () => {
    const href = appDialogDownload?.getAttribute?.("href") || appDialogDownload?.href || "";
    if (href.startsWith("#")) {
      if (appDialog && typeof appDialog.close === "function" && appDialog.open) {
        appDialog.classList?.remove?.("is-closing");
        if (appDialog.dataset) delete appDialog.dataset.closing;
        appDialog.close();
      }
    } else {
      closeAppDownloadDialog(appDialog);
    }
  });
  if (appDialog && typeof appDialog.addEventListener === "function") {
    appDialog.addEventListener("click", (e) => {
      if (e.target === appDialog) {
        closeAppDownloadDialog(appDialog);
      }
    });
  }

  document.querySelectorAll("[data-sample-phone]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sample = btn.getAttribute("data-sample-phone");
      const e164 = normalizeToE164(sample);
      setValue("lookup-phone-input", sample);
      setText("normalized-e164-preview", e164);
      renderAppOnlyLookupGate(e164);
      openAppDownloadDialog(e164);
    });
  });

  onClick("btn-toggle-dispute", () => {
    const panel = getElement("dispute-panel");
    if (!panel) return;
    if (panel.hidden) {
      show("dispute-panel");
    } else {
      hide("dispute-panel");
    }
  });

  onClick("btn-submit-dispute", async (e) => {
    e.preventDefault();
    const submitBtn = getElement("btn-submit-dispute");
    if (submitBtn?.disabled) return;

    const rawPhone = getValue("dispute-phone-input") || getValue("lookup-phone-input");
    const e164 = normalizeToE164(rawPhone);
    const ownerName = getValue("dispute-owner-input").trim();
    const reason = getValue("dispute-reason-input").trim();
    const contactRef = getValue("dispute-contact-input").trim();

    if (!e164 || e164.length < 8 || !ownerName || !reason) {
      setInner(
        "dispute-feedback",
        `<div class="ct-notice tier-suspicious">Isi nomor telepon (minimal 8 digit), nama pemilik, dan alasan sanggahan.</div>`
      );
      return;
    }

    const baseUrl = getApiBaseUrl();
    if (isInsecureApiOnHttps(baseUrl)) {
      setInner(
        "dispute-feedback",
        `<div class="ct-notice tier-suspicious">Portal dibuka melalui HTTPS. Layanan sanggahan memerlukan server API berawalan <span class="ct-mono">https://</span> yang aktif.</div>`
      );
      return;
    }

    setInner("dispute-feedback", `<div class="ct-notice">Mengirim pengajuan sanggahan...</div>`);
    if (submitBtn) submitBtn.disabled = true;

    const res = await postJSON(`${baseUrl}/api/v1/disputes`, {
      phone: e164,
      owner_name: ownerName,
      reason,
      contact_ref: contactRef,
    });
    if (submitBtn) submitBtn.disabled = false;

    const saved = res.data?.data;
    if (res.ok && res.data?.success === true && saved?.dispute_id) {
      setValue("track-dispute-id-input", saved.dispute_id);
      if (saved.tracking_token) {
        setValue("track-dispute-token-input", saved.tracking_token);
      }
      setInner(
        "dispute-feedback",
        `<div class="ct-notice tier-clean ct-dispute-ticket">
          <strong>Sanggahan tercatat (${escapeHTML(saved.status || "UNDER_REVIEW")})</strong>
          <div>ID Sanggahan: <code class="ct-mono">${escapeHTML(saved.dispute_id)}</code></div>
          ${
            saved.tracking_token
              ? `<div>Token Pelacak (simpan token ini): <code class="ct-mono">${escapeHTML(saved.tracking_token)}</code></div>`
              : ""
          }
        </div>`
      );
      return;
    }

    const serverMsg =
      res.data && typeof res.data.message === "string" && res.status >= 400
        ? ` (${escapeHTML(res.data.message)})`
        : "";
    setInner(
      "dispute-feedback",
      `<div class="ct-notice tier-suspicious">Sanggahan belum terkirim${serverMsg}. Periksa koneksi dan server API, lalu coba kembali. Isian Anda tetap tersedia.</div>`
    );
  });

  onClick("btn-track-dispute", async (e) => {
    e.preventDefault();
    const trackBtn = getElement("btn-track-dispute");
    if (trackBtn?.disabled) return;

    const disputeId = getValue("track-dispute-id-input").trim();
    const trackingToken = getValue("track-dispute-token-input").trim();
    if (!disputeId) {
      setInner(
        "dispute-track-result",
        `<div class="ct-notice tier-suspicious">Masukkan ID sanggahan (contoh <span class="ct-mono">DSP_...</span>).</div>`
      );
      return;
    }

    const baseUrl = getApiBaseUrl();
    if (isInsecureApiOnHttps(baseUrl)) {
      setInner(
        "dispute-track-result",
        `<div class="ct-notice tier-suspicious">Portal dibuka melalui HTTPS. Layanan sanggahan memerlukan server API berawalan <span class="ct-mono">https://</span> yang aktif.</div>`
      );
      return;
    }

    setInner("dispute-track-result", `<div class="ct-notice">Memeriksa status sanggahan...</div>`);
    if (trackBtn) trackBtn.disabled = true;

    const headers = trackingToken ? { "X-Tracking-Token": trackingToken } : {};
    const res = await getJSON(`${baseUrl}/api/v1/disputes/${encodeURIComponent(disputeId)}`, {
      headers,
      timeoutMs: 3500,
    });
    if (trackBtn) trackBtn.disabled = false;

    const ticket = res.data?.data;
    if (res.ok && res.data?.success === true && ticket?.dispute_id) {
      setInner(
        "dispute-track-result",
        `<div class="ct-notice tier-clean ct-dispute-ticket">
          <strong>${escapeHTML(ticket.status)} · ${escapeHTML(formatDisputeStatusLabel(ticket.status))}</strong>
          <div>Nomor: <span class="ct-mono">${escapeHTML(ticket.phone_e164 || "—")}</span></div>
          ${ticket.resolution_notes ? `<div>Catatan moderator: ${escapeHTML(ticket.resolution_notes)}</div>` : ""}
        </div>`
      );
      return;
    }

    const errMsg =
      res.data && typeof res.data.message === "string" && res.status >= 400
        ? escapeHTML(res.data.message)
        : "Sanggahan tidak dapat dimuat dari server API.";
    setInner("dispute-track-result", `<div class="ct-notice tier-suspicious">${errMsg}</div>`);
  });

  setInner(
    "lookup-result-container",
    `<div class="ct-notice tier-neutral"><strong>Cek nomor hanya di aplikasi Android.</strong><p>Masukkan nomor telepon untuk mengunduh aplikasi CallTag Android dan melihat reputasi serta variasi tag nama komunitas secara gratis.</p></div>`
  );
}
