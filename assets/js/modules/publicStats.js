/**
 * publicStats.js - Modul Statistik Ancaman Publik Indonesia
 * Hanya menampilkan angka nyata dari GET /api/v1/stats/public tanpa mencampur data contoh.
 */

import { getJSON, setInner, setText, escapeHTML } from "../lib/croot.js";
import { SCAM_CATEGORIES } from "../utils/phone.js";

const TAXONOMY_ORDER = [
  "PINJOL_DC",
  "APK_SNIFFING",
  "IMPERSONATION",
  "JUDOL",
  "SOCIAL_ENG",
  "TELEMARKETING",
];

const COMPACT_LABELS = {
  PINJOL_DC: "Pinjol",
  APK_SNIFFING: "BerkasAPK",
  IMPERSONATION: "Impersonasi",
  JUDOL: "Judol",
  SOCIAL_ENG: "SosialEng",
  TELEMARKETING: "Telemarket",
};

function formatNumberID(num) {
  return Number(num || 0).toLocaleString("id-ID");
}

function getCategoryTier(code) {
  switch (code) {
    case "PINJOL_DC":
    case "APK_SNIFFING":
    case "IMPERSONATION":
      return "tier-danger";
    case "JUDOL":
    case "SOCIAL_ENG":
      return "tier-spam";
    default:
      return "tier-suspicious";
  }
}

function renderUnavailableStats() {
  setText("stat-indexed-phones", "—");
  setText("stat-scam-blocked", "—");
  setText("stat-community-reports", "—");
  setText("stat-source-badge", "Server belum terhubung");

  const rowsHtml = TAXONOMY_ORDER.map((code) => {
    const meta = SCAM_CATEGORIES[code];
    const tierClass = getCategoryTier(code);
    const shortTag = COMPACT_LABELS[code] || meta.shortName;
    return `
      <li class="ct-tax-row">
        <span class="ct-tax-tag ${tierClass}">#${escapeHTML(shortTag)}</span>
        <span class="ct-tax-num ct-mono">—</span>
      </li>
    `;
  }).join("");

  setInner("taxonomy-distribution-grid", rowsHtml);
}

function renderLiveStats(statsData) {
  const totalPhones = Number(
    statsData.total_tracked_numbers ?? statsData.total_indexed_phones ?? 0
  );
  const flaggedRisk =
    typeof statsData.total_scam_blocked === "number"
      ? statsData.total_scam_blocked
      : Number(statsData.danger_scam_count || 0) + Number(statsData.spam_count || 0);

  const categoryTotalsMap = statsData.category_totals || {};
  const mapSum = Object.values(categoryTotalsMap).reduce(
    (a, b) => a + Number(b || 0),
    0
  );
  const totalReports =
    typeof statsData.total_community_reports === "number"
      ? statsData.total_community_reports
      : mapSum;

  setText("stat-indexed-phones", formatNumberID(totalPhones));
  setText("stat-scam-blocked", formatNumberID(flaggedRisk));
  setText("stat-community-reports", formatNumberID(totalReports));
  setText("stat-source-badge", "API aktif");

  const rawDist = Array.isArray(statsData.category_distribution)
    ? statsData.category_distribution
    : [];
  const distMap = {};
  rawDist.forEach((item) => {
    const code = item.category_code || item.category;
    if (code) distMap[code] = Number(item.report_count ?? item.count ?? 0);
  });
  Object.entries(categoryTotalsMap).forEach(([code, cnt]) => {
    if (distMap[code] === undefined) {
      distMap[code] = Number(cnt || 0);
    }
  });

  const rowsHtml = TAXONOMY_ORDER.map((code) => {
    const meta = SCAM_CATEGORIES[code];
    const reportCount = Number(distMap[code] ?? 0);
    const tierClass = getCategoryTier(code);
    const shortTag = COMPACT_LABELS[code] || meta.shortName;
    return `
      <li class="ct-tax-row">
        <span class="ct-tax-tag ${tierClass}">#${escapeHTML(shortTag)}</span>
        <span class="ct-tax-num ct-mono">${formatNumberID(reportCount)}</span>
      </li>
    `;
  }).join("");

  setInner("taxonomy-distribution-grid", rowsHtml);
}

export async function initPublicStatsModule(getApiBaseUrl, force = false) {
  renderUnavailableStats();

  const shouldFetch =
    force ||
    Boolean(localStorage.getItem("calltag_api_base_url")) ||
    window.location.hostname === "localhost";
  if (!shouldFetch) return;

  const baseUrl = getApiBaseUrl();
  const res = await getJSON(`${baseUrl}/api/v1/stats/public`, { timeoutMs: 3000 });

  if (res.ok && res.data && res.data.success !== false) {
    const payload = res.data.data || res.data;
    if (payload && typeof payload === "object" && !payload.message) {
      renderLiveStats(payload);
    }
  }
}
