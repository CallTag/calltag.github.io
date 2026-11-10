/**
 * publicStats.js - Modul Statistik Ancaman Publik Indonesia
 */

import { getJSON, setInner, setText, escapeHTML } from "../lib/croot.js";
import { SCAM_CATEGORIES } from "../utils/phone.js";
import { FALLBACK_PUBLIC_STATS } from "../data/fallbackData.js";

const TAXONOMY_ORDER = [
  "PINJOL_DC",
  "APK_SNIFFING",
  "IMPERSONATION",
  "JUDOL",
  "SOCIAL_ENG",
  "TELEMARKETING",
];

function formatNumberID(num) {
  return Number(num || 0).toLocaleString("id-ID");
}

const COMPACT_LABELS = {
  PINJOL_DC: "Pinjol",
  APK_SNIFFING: "BerkasAPK",
  IMPERSONATION: "Impersonasi",
  JUDOL: "Judol",
  SOCIAL_ENG: "SosialEng",
  TELEMARKETING: "Telemarket",
};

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

function renderPublicStats(statsData, sourceMode) {
  const totalPhones =
    statsData.total_indexed_phones ??
    statsData.total_tracked_numbers ??
    FALLBACK_PUBLIC_STATS.total_indexed_phones;
  const computedBlocked = (statsData.danger_scam_count || 0) + (statsData.spam_count || 0);
  const totalBlocked =
    statsData.total_scam_blocked ??
    (computedBlocked > 0 ? computedBlocked : FALLBACK_PUBLIC_STATS.total_scam_blocked);

  const categoryTotalsMap = statsData.category_totals || {};
  const mapSum = Object.values(categoryTotalsMap).reduce((a, b) => a + Number(b || 0), 0);

  const totalReports =
    statsData.total_community_reports ??
    (mapSum > 0 ? mapSum : FALLBACK_PUBLIC_STATS.total_community_reports);

  setText("stat-indexed-phones", formatNumberID(totalPhones));
  setText("stat-scam-blocked", formatNumberID(totalBlocked));
  setText("stat-community-reports", formatNumberID(totalReports));
  setText(
    "stat-source-badge",
    sourceMode === "LIVE_API" ? "API aktif" : "Data contoh lokal"
  );

  const rawDist = Array.isArray(statsData.category_distribution)
    ? statsData.category_distribution
    : [];

  const distMap = {};
  rawDist.forEach((item) => {
    const code = item.category_code || item.category;
    if (code) {
      distMap[code] = item;
    }
  });
  Object.entries(categoryTotalsMap).forEach(([code, cnt]) => {
    if (!distMap[code]) {
      distMap[code] = { category_code: code, report_count: Number(cnt || 0) };
    }
  });

  const totalCountSum = TAXONOMY_ORDER.reduce((acc, code) => {
    const item = distMap[code];
    const count = item ? (item.report_count ?? item.count ?? 0) : 0;
    return acc + count;
  }, 0);

  const rowsHtml = TAXONOMY_ORDER.map((code) => {
    const meta = SCAM_CATEGORIES[code];
    const apiItem = distMap[code] || {};
    const fallbackItem =
      FALLBACK_PUBLIC_STATS.category_distribution.find((d) => d.category_code === code) || {};

    const reportCount =
      totalCountSum > 0
        ? (apiItem.report_count ?? apiItem.count ?? 0)
        : (fallbackItem.report_count ?? 0);

    const pct =
      totalCountSum > 0
        ? typeof apiItem.percentage === "number"
          ? apiItem.percentage
          : Number(((reportCount / totalCountSum) * 100).toFixed(1))
        : (fallbackItem.percentage ?? 0);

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
  renderPublicStats(FALLBACK_PUBLIC_STATS, "FALLBACK");

  const shouldFetch =
    force ||
    Boolean(localStorage.getItem("calltag_api_base_url")) ||
    window.location.hostname === "localhost";
  if (!shouldFetch) return;

  const baseUrl = getApiBaseUrl();
  const res = await getJSON(`${baseUrl}/api/v1/stats/public`, { timeoutMs: 3000 });

  if (res.ok && res.data) {
    const payload = res.data.data || res.data;
    renderPublicStats(payload, "LIVE_API");
  }
}
