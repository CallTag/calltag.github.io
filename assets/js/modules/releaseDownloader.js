/**
 * releaseDownloader.js - Pengunduh APK Android Dinamis dari GitHub Releases
 */

import { getJSON, setText, setInner, getElement, escapeHTML } from "../lib/croot.js";

const DEFAULT_GITHUB_OWNER = "CallTag";
const DEFAULT_GITHUB_REPO = "CallTag";

function formatFileSize(bytes) {
  if (!bytes || isNaN(bytes)) return "Android 8.0+";
  const mb = Number(bytes) / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function formatDateID(isoString) {
  if (!isoString) return "Terbaru";
  try {
    return new Date(isoString).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch (_) {
    return isoString.slice(0, 10);
  }
}

function renderReleaseLink(downloadBtn, releasesPageUrl) {
  setText("apk-release-tag", "GitHub Releases");
  setText("apk-release-meta", "Pilih versi dan berkas APK di GitHub · Android 8.0 ke atas");
  setText("apk-release-status-pill", "Lihat rilis");
  if (downloadBtn) {
    downloadBtn.href = releasesPageUrl;
    downloadBtn.textContent = "Buka unduhan GitHub";
  }
}

function safeHttpsUrl(raw, fallback) {
  try {
    const parsed = new URL(String(raw || ""));
    if (parsed.protocol === "https:") return parsed.href;
  } catch (_) {
    // Abaikan URL tidak valid
  }
  return fallback;
}

export async function initReleaseDownloader(customOwner = null) {
  const owner = (
    customOwner ||
    localStorage.getItem("calltag_gh_owner") ||
    DEFAULT_GITHUB_OWNER
  ).trim();
  const repo = DEFAULT_GITHUB_REPO;
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo
  )}/releases/latest`;
  const releasesPageUrl = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo
  )}/releases`;

  const downloadBtn = getElement("btn-download-apk");
  const dialogDownloadBtn = getElement("app-dialog-download");
  const fallbackLink = getElement("link-github-releases");
  if (fallbackLink) {
    fallbackLink.href = releasesPageUrl;
  }

  const res = await getJSON(apiUrl, {
    timeoutMs: 5000,
    headers: {
      Accept: "application/vnd.github+json",
    },
  });

  if (res.ok && res.data && res.data.tag_name) {
    const release = res.data;
    const tagName = release.tag_name;
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const apkAsset = assets.find((a) => a.name && a.name.toLowerCase().endsWith(".apk"));
    const aabAsset = assets.find((a) => a.name && a.name.toLowerCase().endsWith(".aab"));

    const apkDownloadUrl = safeHttpsUrl(
      apkAsset ? apkAsset.browser_download_url : release.html_url,
      releasesPageUrl
    );
    const apkSizeLabel = apkAsset ? formatFileSize(apkAsset.size) : "APK Resmi";
    const publishedDate = formatDateID(release.published_at || release.created_at);

    setText("apk-release-tag", tagName);
    setText(
      "apk-release-meta",
      `Ukuran ${apkSizeLabel} · Diperbarui ${publishedDate} · Android 8.0 ke atas`
    );

    if (downloadBtn) {
      downloadBtn.href = apkDownloadUrl;
      downloadBtn.setAttribute("data-release-tag", tagName);
      downloadBtn.textContent = apkAsset ? "Unduh APK CallTag" : "Buka unduhan GitHub";
    }
    if (dialogDownloadBtn && apkAsset) {
      dialogDownloadBtn.href = apkDownloadUrl;
    }

    const badgeStatus = getElement("apk-release-status-pill");
    if (badgeStatus) {
      badgeStatus.className = "ct-badge tier-clean";
      badgeStatus.textContent = apkAsset ? "Siap diunduh" : "Lihat rilis";
    }

    if (aabAsset) {
      const aabUrl = safeHttpsUrl(aabAsset.browser_download_url, "");
      if (aabUrl) {
        setInner(
          "apk-extra-assets",
          `<a href="${escapeHTML(
            aabUrl
          )}" target="_blank" rel="noopener" class="ct-mini-btn ct-mini-btn--ghost">Unduh Paket AAB</a>`
        );
      }
    }
  } else {
    renderReleaseLink(downloadBtn, releasesPageUrl);
  }
}
