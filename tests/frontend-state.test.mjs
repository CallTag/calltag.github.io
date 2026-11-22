import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { initEmergencyDirectoryModule } from '../assets/js/modules/emergencyDirectory.js';
import { initPublicStatsModule } from '../assets/js/modules/publicStats.js';
import { initReleaseDownloader } from '../assets/js/modules/releaseDownloader.js';
import { executePhoneLookup, initPhoneLookupModule } from '../assets/js/modules/phoneLookup.js';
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
  ];
  for (const id of ids) elements.set(id, {
    value: '', textContent: '', innerHTML: '', hidden: false, disabled: false, listeners: {},
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(type, callback) { this.listeners[type] = callback; },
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
