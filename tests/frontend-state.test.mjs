import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { initEmergencyDirectoryModule } from '../assets/js/modules/emergencyDirectory.js';
import { initOfficialChannelsModule } from '../assets/js/modules/officialChannels.js';
import { initPublicStatsModule } from '../assets/js/modules/publicStats.js';
import { initReleaseDownloader } from '../assets/js/modules/releaseDownloader.js';
import { executePhoneLookup, initPhoneLookupModule } from '../assets/js/modules/phoneLookup.js';
import { shouldProbeLiveApi } from '../assets/js/lib/apiConfig.js';
import { CALL_TYPES, SCAM_CATEGORIES, normalizeToE164 } from '../assets/js/utils/phone.js';

const indexHtml = fs.readFileSync(
  path.resolve(import.meta.dirname, '../index.html'),
  'utf8'
);

function setup() {
  const elements = new Map();
  const ids = [
    'lookup-result-container', 'lookup-phone-input', 'normalized-e164-preview',
    'btn-run-lookup', 'btn-toggle-dispute', 'dispute-panel',
    'dispute-phone-input', 'dispute-owner-input', 'dispute-reason-input', 'dispute-contact-input',
    'btn-submit-dispute', 'dispute-feedback',
    'track-dispute-id-input', 'track-dispute-token-input', 'btn-track-dispute', 'dispute-track-result',
    'local-emergency-grid', 'national-emergency-grid', 'local-emergency-count', 'emergency-province-select', 'emergency-city-search',
    'stat-indexed-phones', 'stat-scam-blocked', 'stat-community-reports', 'stat-source-badge', 'taxonomy-distribution-grid',
    'apk-release-tag', 'apk-release-meta', 'apk-release-status-pill', 'btn-download-apk', 'link-github-releases',
    'app-download-dialog', 'app-dialog-phone', 'app-dialog-close', 'app-dialog-download',
  ];
  for (const id of ids) elements.set(id, {
    value: '', textContent: '', innerHTML: '', hidden: false, disabled: false, open: false, listeners: {},
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(type, callback) { this.listeners[type] = callback; },
    showModal() { this.open = true; },
    close() { this.open = false; },
  });
  globalThis.document = {
    getElementById: id => elements.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  globalThis.localStorage = { getItem: () => null };
  globalThis.window = { location: { hostname: 'calltag.example' } };
  globalThis.fetch = async () => { throw new Error('Offline'); };
  return id => elements.get(id);
}

// Data yang tidak tersedia tidak boleh berubah menjadi jaminan nomor aman.
test('nomor di luar data lokal berstatus belum diketahui beserta konteks operator', async () => {
  const el = setup();
  await executePhoneLookup('081200000001', () => 'http://localhost:8080');
  const html = el('lookup-result-container').innerHTML;
  assert.match(html, /Belum ada data/);
  assert.match(html, /Telkomsel/);
  assert.doesNotMatch(html, /Nomor Aman|>0\/100</);
});

test('normalisasi E.164 mempertahankan kode negara internasional dan nomor layanan 150xxxx', () => {
  assert.equal(normalizeToE164('+85512345678'), '+85512345678');
  assert.equal(normalizeToE164('+81312345678'), '+81312345678');
  assert.equal(normalizeToE164('1500888'), '1500888');
  assert.equal(normalizeToE164('081299887766'), '+6281299887766');
});

test('enum call_type dan kategori INFO_TAG sinkron dengan backend', () => {
  assert.deepEqual(CALL_TYPES, ['CELLULAR_CALL', 'WHATSAPP_CALL', 'WHATSAPP_CHAT', 'SMS']);
  assert.ok(SCAM_CATEGORIES.INFO_TAG);
  assert.equal(SCAM_CATEGORIES.INFO_TAG.weight, '0.0x');
});

test('halaman awal meminta input tanpa memeriksa nomor demo dan menonaktifkan form lapor cepat web', () => {
  const el = setup();
  initPhoneLookupModule(() => 'http://localhost:8080');
  assert.match(el('lookup-result-container').innerHTML, /Masukkan nomor/);
  assert.doesNotMatch(indexHtml, /id="btn-submit-quick-report"|id="quick-report-panel"/);
});

test('pengajuan sanggahan gagal mempertahankan isian dan tidak mengubah reputasi', async () => {
  const el = setup();
  initPhoneLookupModule(() => 'http://localhost:8080');
  el('dispute-phone-input').value = '+6281200000001';
  el('dispute-owner-input').value = 'Toko Nusantara';
  el('dispute-reason-input').value = 'Nomor resmi admin pengiriman';
  el('dispute-contact-input').value = 'admin@tokonusantara.example';
  const before = el('lookup-result-container').innerHTML;
  await el('btn-submit-dispute').listeners.click({ preventDefault() {} });
  assert.match(el('dispute-feedback').innerHTML, /belum terkirim/i);
  assert.equal(el('dispute-owner-input').value, 'Toko Nusantara');
  assert.equal(el('dispute-reason-input').value, 'Nomor resmi admin pengiriman');
  assert.equal(el('lookup-result-container').innerHTML, before);
  assert.equal(el('btn-submit-dispute').disabled, false);
});

// Respons HTML dari server statis tidak membuktikan sanggahan tersimpan.
test('HTTP 200 non-JSON saat kirim sanggahan tidak dianggap sukses', async () => {
  const el = setup();
  initPhoneLookupModule(() => 'http://localhost:8080');
  el('dispute-phone-input').value = '+6281200000001';
  el('dispute-owner-input').value = 'Toko Nusantara';
  el('dispute-reason-input').value = 'Nomor resmi admin pengiriman';
  globalThis.fetch = async () => new Response('<html>Halaman statis</html>', { headers: { 'Content-Type': 'text/html' } });
  await el('btn-submit-dispute').listeners.click({ preventDefault() {} });
  assert.match(el('dispute-feedback').innerHTML, /belum terkirim/i);
});

test('pengajuan dan pelacakan dispute guest mengirim header tracking token dan menampilkan status server', async () => {
  const el = setup();
  initPhoneLookupModule(() => 'http://localhost:8080');
  el('dispute-phone-input').value = '081200009999';
  el('dispute-owner-input').value = 'Kurir Resmi';
  el('dispute-reason-input').value = 'Nomor operasional pengiriman resmi';
  let trackedHeaders = null;
  globalThis.fetch = async (url, init) => {
    if (url.endsWith('/api/v1/disputes') && init?.method === 'POST') {
      return new Response(JSON.stringify({
        success: true,
        code: 201,
        data: { dispute_id: 'DSP_12345', status: 'UNDER_REVIEW', tracking_token: 'tok-abc-999' },
      }), { status: 201, headers: { 'Content-Type': 'application/json' } });
    }
    if (url.includes('/api/v1/disputes/DSP_12345')) {
      trackedHeaders = init?.headers;
      return new Response(JSON.stringify({
        success: true,
        code: 200,
        data: {
          dispute_id: 'DSP_12345',
          phone_e164: '+6281200009999',
          status: 'ACCEPTED',
          resolution_notes: 'Bukti kepemilikan diverifikasi moderator.',
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error(`Unexpected fetch ${url}`);
  };
  await el('btn-submit-dispute').listeners.click({ preventDefault() {} });
  assert.match(el('dispute-feedback').innerHTML, /DSP_12345/);
  assert.match(el('dispute-feedback').innerHTML, /tok-abc-999/);
  assert.equal(el('track-dispute-id-input').value, 'DSP_12345');
  assert.equal(el('track-dispute-token-input').value, 'tok-abc-999');

  await el('btn-track-dispute').listeners.click({ preventDefault() {} });
  assert.equal(trackedHeaders['X-Tracking-Token'], 'tok-abc-999');
  assert.match(el('dispute-track-result').innerHTML, /ACCEPTED/);
  assert.match(el('dispute-track-result').innerHTML, /Bukti kepemilikan diverifikasi moderator/);
});

test('statistik publik tidak mencampur angka contoh saat offline maupun saat server mengembalikan nol', async () => {
  assert.doesNotMatch(indexHtml, /id="stat-source-badge"[^>]*>391 laporan/);
  assert.doesNotMatch(indexHtml, /id="stat-community-reports"[^>]*>391</);

  const el = setup();
  await initPublicStatsModule(() => 'http://localhost:8080');
  assert.equal(el('stat-indexed-phones').textContent, '—');
  assert.equal(el('stat-community-reports').textContent, '—');
  assert.match(el('stat-source-badge').textContent, /belum terhubung/i);

  globalThis.fetch = async () => new Response(JSON.stringify({
    success: true,
    code: 200,
    data: {
      total_tracked_numbers: 2,
      danger_scam_count: 0,
      spam_count: 0,
      suspicious_count: 1,
      category_totals: { PINJOL_DC: 0, APK_SNIFFING: 0, IMPERSONATION: 0, JUDOL: 0, SOCIAL_ENG: 0, TELEMARKETING: 0 },
    },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });

  await initPublicStatsModule(() => 'http://localhost:8080', true);
  assert.equal(el('stat-indexed-phones').textContent, '2');
  assert.equal(el('stat-scam-blocked').textContent, '0');
  assert.equal(el('stat-community-reports').textContent, '0');
  assert.doesNotMatch(el('taxonomy-distribution-grid').innerHTML, /112|145|391/);
});

test('rilis yang belum diverifikasi tidak diberi versi atau status stabil', async () => {
  const el = setup();
  await initReleaseDownloader();
  assert.doesNotMatch(el('apk-release-tag').textContent, /v1\.0\.0/);
  assert.equal(el('apk-release-status-pill').textContent, 'Lihat rilis');
  assert.match(el('btn-download-apk').href, /github\.com\/CallTag\/CallTag\/releases$/);
});

test('seluruh posko hasil filter tersedia sesuai jumlah yang ditampilkan', async () => {
  const el = setup();
  await initEmergencyDirectoryModule(() => 'http://localhost:8080');
  const rows = el('local-emergency-grid').innerHTML.match(/class="ct-unit-row"/g) || [];
  assert.equal(rows.length, parseInt(el('local-emergency-count').textContent, 10));
});

test('phoneLookup menampilkan status moderasi bahaya, label terverifikasi ramah, dan INFO_TAG secara akurat', async () => {
  const el = setup();
  globalThis.localStorage = { getItem: (k) => (k === 'calltag_api_base_url' ? 'https://api.calltag.example' : null) };
  globalThis.window = { location: { hostname: 'calltag.github.io', protocol: 'https:' } };

  // 1. SPAM dengan pending_danger_review
  globalThis.fetch = async (url) => {
    if (url.includes('/reports')) {
      return new Response(JSON.stringify({
        success: true,
        data: {
          reports: [{
            category_code: 'INFO_TAG',
            custom_tag: 'Kurir Resmi Area Barat',
            comment: 'Pengiriman paket reguler',
            call_type: 'WHATSAPP_CHAT',
            created_at: '2026-11-28T09:00:00Z',
          }],
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({
      success: true,
      data: {
        found: true,
        phone_e164: '+6281234560001',
        reputation_level: 'SPAM',
        risk_score: 76,
        pending_danger_review: true,
        moderator_confirmed_danger: false,
        unique_reporters: 5,
        total_reports: 5,
        top_community_label: 'Penagih Agresif',
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  await executePhoneLookup('081234560001', () => 'https://api.calltag.example');
  let html = el('lookup-result-container').innerHTML;
  assert.match(html, /Dilaporkan, Belum Terverifikasi/i);
  assert.match(html, /Info Layanan/i);

  // 2. DANGER_SCAM dengan moderator_confirmed_danger + moderator_confirmed_at
  globalThis.fetch = async (url) => {
    if (url.includes('/reports')) {
      return new Response(JSON.stringify({ success: true, data: { reports: [] } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({
      success: true,
      data: {
        found: true,
        phone_e164: '+6281234560002',
        reputation_level: 'DANGER_SCAM',
        risk_score: 91,
        moderator_confirmed_danger: true,
        moderator_confirmed_at: '2026-11-27T10:00:00Z',
        unique_reporters: 9,
        total_reports: 12,
        top_community_label: 'Kurir File APK',
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  await executePhoneLookup('081234560002', () => 'https://api.calltag.example');
  html = el('lookup-result-container').innerHTML;
  assert.match(html, /Risiko Dikonfirmasi Moderator/i);
  assert.match(html, /Dikonfirmasi moderator/i);

  // 3. Verified PUBLIC_SERVICE tidak menampilkan enum mentah
  globalThis.fetch = async (url) => {
    if (url.includes('/reports')) {
      return new Response(JSON.stringify({ success: true, data: { reports: [] } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({
      success: true,
      data: {
        found: true,
        phone_e164: '+6281157157157',
        reputation_level: 'CLEAN',
        risk_score: 0,
        is_whitelisted_verified: true,
        verified_label: 'PUBLIC_SERVICE',
        verified_source_url: 'https://sipasti.ojk.go.id',
        verified_at: '2026-11-16T00:00:00Z',
        top_community_label: 'Kontak OJK 157',
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  await executePhoneLookup('+6281157157157', () => 'https://api.calltag.example');
  html = el('lookup-result-container').innerHTML;
  assert.match(html, /Layanan Publik/);
  assert.doesNotMatch(html, /PUBLIC_SERVICE/);
});

test('officialChannels menolak skema URL berbahaya seperti javascript: dari respons API', async () => {
  setup();
  const linkEl = { href: 'https://aduannomor.id' };
  const descEl = { textContent: '' };
  const screenEl = { innerHTML: '' };
  const badgeEl = { textContent: '' };
  globalThis.document.getElementById = (id) => (id === 'official-channels-source-badge' ? badgeEl : null);
  globalThis.document.querySelector = (sel) => {
    if (sel === '[data-channel-panel="0"]') return { querySelector: (s) => (s === '[data-ch-link]' ? linkEl : descEl) };
    if (sel === '[data-channel-screen="0"]') return screenEl;
    return null;
  };
  globalThis.localStorage = { getItem: (k) => (k === 'calltag_api_base_url' ? 'https://api.calltag.example' : null) };
  globalThis.fetch = async () => new Response(JSON.stringify({
    success: true,
    data: [{
      agency_name: 'Kanal Uji',
      service_title: 'Layanan',
      scope_description: 'Deskripsi',
      website_url: 'javascript:alert(1)',
      secondary_url: 'javascript:alert(2)',
      whatsapp_number: 'javascript:alert(3)',
      hotline_phone: '159<script>',
      required_evidence_checklist: ['Bukti 1'],
    }],
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });

  await initOfficialChannelsModule(() => 'https://api.calltag.example', true);
  assert.match(linkEl.href, /^https:\/\//);
  assert.doesNotMatch(screenEl.innerHTML, /javascript:/i);
  assert.doesNotMatch(screenEl.innerHTML, /<script>/i);
});

test('pengajuan sanggahan pada portal HTTPS menolak API http:// non-aman secara eksplisit', async () => {
  const el = setup();
  globalThis.window = { location: { hostname: 'calltag.github.io', protocol: 'https:' } };
  let fetchCalled = false;
  globalThis.fetch = async () => { fetchCalled = true; throw new Error('should not call'); };
  initPhoneLookupModule(() => 'http://localhost:8080');
  el('dispute-phone-input').value = '+6281200000001';
  el('dispute-owner-input').value = 'Toko Aman';
  el('dispute-reason-input').value = 'Nomor usaha resmi';
  await el('btn-submit-dispute').listeners.click({ preventDefault() {} });
  assert.equal(fetchCalled, false);
  assert.match(el('dispute-feedback').innerHTML, /HTTPS/i);
});

test('shouldProbeLiveApi otomatis aktif untuk URL produksi HTTPS tanpa localStorage dan menolak localhost default di host publik', () => {
  setup();
  globalThis.window = { location: { hostname: 'calltag.github.io', protocol: 'https:' } };
  assert.equal(shouldProbeLiveApi('http://localhost:8080'), false);
  assert.equal(shouldProbeLiveApi('https://api.calltag.example'), true);
});

test('cek nomor manual di web membuka gate Android-only & dialog unduh tanpa memanggil API lookup atau menampilkan hasil di belakang dialog', async () => {
  const el = setup();
  globalThis.localStorage = { getItem: (k) => (k === 'calltag_api_base_url' ? 'https://api.calltag.example' : null) };
  globalThis.window = { location: { hostname: 'calltag.github.io', protocol: 'https:' } };
  let phoneFetchCalled = false;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/api/v1/phones/')) phoneFetchCalled = true;
    throw new Error(`Unexpected fetch ${url}`);
  };

  initPhoneLookupModule(() => 'https://api.calltag.example');
  el('lookup-phone-input').value = '0222500989';
  await el('btn-run-lookup').listeners.click();
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(phoneFetchCalled, false);
  assert.equal(el('app-download-dialog').open, true);
  assert.equal(el('app-dialog-phone').textContent, '+62222500989');
  assert.doesNotMatch(indexHtml, /Lihat ringkasan di web/);

  const html = el('lookup-result-container').innerHTML;
  assert.match(html, /Khusus Aplikasi Android/);
  assert.match(html, /#unduh/);
  assert.match(html, /\+62222500989/);
  assert.match(html, /data-open-dispute/);
  assert.doesNotMatch(html, /Belum ada data|BAAK Kampus|skor|ct-metrics/i);

  el('app-dialog-close').listeners.click();
  assert.equal(el('app-download-dialog').open, false);
});

test('halaman HTML publik bebas istilah kampus usang dan semua aset lokal tersedia', () => {
  const pages = ['index.html', 'privacy.html', 'terms.html'];
  for (const page of pages) {
    const html = fs.readFileSync(path.resolve(import.meta.dirname, '..', page), 'utf8');
    assert.doesNotMatch(html, /\b(kampus|mahasiswa|BAAK)\b/i, `Terdapat teks kampus usang di ${page}`);
    for (const match of html.matchAll(/(?:href|src)="(assets\/[^"]+)"/g)) {
      const assetPath = path.resolve(import.meta.dirname, '..', match[1]);
      assert.ok(fs.existsSync(assetPath), `Aset tidak ditemukan: ${match[1]} pada ${page}`);
    }
  }
});

