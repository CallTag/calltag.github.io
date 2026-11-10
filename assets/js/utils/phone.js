/**
 * phone.js - Utilitas Normalisasi Nomor Telepon E.164 Indonesia, WhatsApp Link,
 * serta Taksonomi Reputasi & Scam sesuai PRD CallTag Indonesia.
 */

export const REPUTATION_META = {
  DANGER_SCAM: {
    code: "DANGER_SCAM",
    label: "DANGER SCAM (Bahaya Tinggi)",
    shortLabel: "DANGER_SCAM",
    tierClass: "tier-danger",
    actionRecommendation: "Jangan angkat telepon, jangan klik tautan/file APK di WhatsApp, dan blokir segera.",
  },
  SPAM: {
    code: "SPAM",
    label: "SPAM TERKONFIRMASI",
    shortLabel: "SPAM",
    tierClass: "tier-spam",
    actionRecommendation: "Dilaporkan banyak pengguna sebagai penagihan agresif atau spam berulang.",
  },
  SUSPICIOUS: {
    code: "SUSPICIOUS",
    label: "MENCURIGAKAN (Waspada)",
    shortLabel: "SUSPICIOUS",
    tierClass: "tier-suspicious",
    actionRecommendation: "Terdapat laporan awal dari komunitas. Jangan berikan kode OTP, PIN, atau data pribadi.",
  },
  CLEAN: {
    code: "CLEAN",
    label: "AMAN / BELUM ADA LAPORAN",
    shortLabel: "CLEAN",
    tierClass: "tier-clean",
    actionRecommendation: "Nomor belum memiliki laporan buruk signifikan atau termasuk kontak resmi terverifikasi.",
  },
};

export const SCAM_CATEGORIES = {
  PINJOL_DC: {
    code: "PINJOL_DC",
    name: "Pinjol Ilegal & Debt Collector Meresahkan",
    shortName: "Pinjol Ilegal / DC",
    weight: "1.3x",
    description: "Intimidasi kontak darurat, ancaman sebar data pribadi, dan penagihan pinjaman online tidak berizin OJK.",
  },
  APK_SNIFFING: {
    code: "APK_SNIFFING",
    name: "Penipuan Modus File APK (Kurir Paket, Undangan, Surat Tilang)",
    shortName: "Modus File .APK",
    weight: "1.5x",
    description: "Pengiriman malware penyadap SMS OTP berkedok resi kurir ekspedisi, undangan nikah digital, atau surat tilang ETLE.",
  },
  IMPERSONATION: {
    code: "IMPERSONATION",
    name: "Impersonasi / CS Bank, Pajak, & Bea Cukai Palsu",
    shortName: "Impersonasi Instansi",
    weight: "1.4x",
    description: "Penyamaran sebagai Call Center Bank, DJP Pajak (pemadanan NIK-NPWP), atau petugas Bea Cukai.",
  },
  JUDOL: {
    code: "JUDOL",
    name: "Promosi Judi Online",
    shortName: "Judi Online",
    weight: "1.2x",
    description: "Blast telepon, robocall, dan pesan WhatsApp promosi situs slot/judi daring ilegal.",
  },
  SOCIAL_ENG: {
    code: "SOCIAL_ENG",
    name: "Penipuan Sosial / Hipnotis Telepon",
    shortName: "Rekayasa Sosial",
    weight: "1.3x",
    description: "Kabar darurat keluarga kecelakaan/ditangkap polisi atau rekayasa psikologis pengambilalihan akun.",
  },
  TELEMARKETING: {
    code: "TELEMARKETING",
    name: "Telemarketing / Spam Promosi Agresif",
    shortName: "Telemarketing",
    weight: "1.0x",
    description: "Penawaran KTA, kartu kredit, atau asuransi berulang tanpa persetujuan konsumen.",
  },
};

export const CAPABILITY_LABELS = {
  FIRE_RESCUE: "Pemadaman Kebakaran",
  ANIMAL_EVAC: "Evakuasi Hewan Berbisa & Sarang Tawon",
  DISASTER_RESCUE: "Penyelamatan Non-Kebakaran (Cincin/Kunci/Pohon)",
  TRAFFIC_ACCIDENT: "Kecelakaan Lalu Lintas",
  MEDICAL_ICU: "IGD & Ambulans Medis 24 Jam",
  CRIME_REPORT: "Laporan Tindak Pidana & Gangguan Kamtibmas",
};

/**
 * Menormalisasi input nomor telepon Indonesia menjadi standar E.164 (+62...)
 * atau mempertahankan shortcode darurat (3-6 digit).
 */
export function normalizeToE164(rawInput) {
  if (!rawInput) return "";
  const trimmed = String(rawInput).trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");

  if (!digits) return "";

  // Shortcode darurat nasional (112, 110, 113, 119, 115, 123, 14080, 157)
  if (digits.length >= 3 && digits.length <= 6 && !digits.startsWith("0")) {
    return digits;
  }

  // Nomor lokal 08xx atau 021xx -> +628xx / +6221xx
  if (digits.startsWith("0")) {
    return "+62" + digits.slice(1);
  }

  // Nomor diawali 62...
  if (digits.startsWith("62")) {
    return "+" + digits;
  }

  // Nomor diawali 8xx tanpa 0
  if (digits.startsWith("8") && digits.length >= 8) {
    return "+62" + digits;
  }

  return hasPlus ? "+" + digits : "+62" + digits;
}

/**
 * Mengubah nomor WhatsApp ke URL resmi https://wa.me/62... dengan pesan pra-isi
 */
export function buildWhatsAppUrl(rawNumber, messageText = "") {
  if (!rawNumber) return "";
  const e164 = normalizeToE164(rawNumber);
  const cleanDigits = e164.replace(/\D/g, "");
  if (!cleanDigits) return "";
  const baseUrl = `https://wa.me/${cleanDigits}`;
  if (!messageText) return baseUrl;
  return `${baseUrl}?text=${encodeURIComponent(messageText)}`;
}

