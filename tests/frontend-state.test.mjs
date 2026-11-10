import test from 'node:test';
import assert from 'node:assert/strict';
import { initEmergencyDirectoryModule } from '../assets/js/modules/emergencyDirectory.js';
import { initReleaseDownloader } from '../assets/js/modules/releaseDownloader.js';
import { executePhoneLookup, initPhoneLookupModule } from '../assets/js/modules/phoneLookup.js';

function setup() {
  const elements = new Map();
  const ids = ['lookup-result-container', 'lookup-phone-input', 'normalized-e164-preview',
    'report-phone-input', 'report-category-select', 'report-custom-tag', 'report-method-select',
    'report-comment-input', 'quick-report-feedback', 'btn-submit-quick-report',
    'btn-run-lookup', 'btn-toggle-quick-report', 'quick-report-panel',
    'local-emergency-grid', 'national-emergency-grid', 'local-emergency-count', 'emergency-province-select', 'emergency-city-search',
    'apk-release-tag', 'apk-release-meta', 'apk-release-status-pill', 'btn-download-apk', 'link-github-releases'];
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
test('nomor di luar data lokal berstatus belum diketahui', async () => {
  const el = setup();
  await executePhoneLookup('081200000001', () => 'http://localhost:8080');
  const html = el('lookup-result-container').innerHTML;
  assert.match(html, /Belum ada data/);
  assert.doesNotMatch(html, /Nomor Aman|>0\/100</);
});

test('halaman awal meminta input tanpa memeriksa nomor demo', () => {
  const el = setup();
  initPhoneLookupModule(() => 'http://localhost:8080');
  assert.match(el('lookup-result-container').innerHTML, /Masukkan nomor/);
  assert.equal(el('report-phone-input').value, '');
});

test('laporan gagal tetap mempertahankan isian dan tidak mengubah reputasi', async () => {
  const el = setup();
  initPhoneLookupModule(() => 'http://localhost:8080');
  el('report-phone-input').value = '+6281200000001';
  el('report-category-select').value = 'APK_SNIFFING';
  el('report-custom-tag').value = 'Kurir mencurigakan';
  el('report-comment-input').value = 'Mengirim berkas APK';
  const before = el('lookup-result-container').innerHTML;
  await el('btn-submit-quick-report').listeners.click({ preventDefault() {} });
  assert.match(el('quick-report-feedback').innerHTML, /belum terkirim/i);
  assert.equal(el('report-custom-tag').value, 'Kurir mencurigakan');
  assert.equal(el('report-comment-input').value, 'Mengirim berkas APK');
  assert.equal(el('lookup-result-container').innerHTML, before);
  assert.equal(el('btn-submit-quick-report').disabled, false);
});

// Respons HTML dari server statis tidak membuktikan laporan tersimpan.
test('HTTP 200 tanpa pengakuan laporan tidak dianggap sukses', async () => {
  const el = setup();
  initPhoneLookupModule(() => 'http://localhost:8080');
  el('report-phone-input').value = '+6281200000001';
  el('report-custom-tag').value = 'Kurir mencurigakan';
  globalThis.fetch = async () => new Response('<html>Halaman statis</html>', { headers: { 'Content-Type': 'text/html' } });
  await el('btn-submit-quick-report').listeners.click({ preventDefault() {} });
  assert.match(el('quick-report-feedback').innerHTML, /belum terkirim/i);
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
