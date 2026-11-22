/**
 * phone.js - Utilitas Normalisasi Nomor Telepon E.164 Indonesia, WhatsApp Link,
 * Deteksi Konteks HLR/PSTN/Negara, serta Taksonomi Reputasi & Scam CallTag.
 */

export const CALL_TYPES = [
  "CELLULAR_CALL",
  "WHATSAPP_CALL",
  "WHATSAPP_CHAT",
  "SMS",
];

export const REPUTATION_META = {
  DANGER_SCAM: {
    code: "DANGER_SCAM",
    label: "DANGER SCAM (Bahaya Tinggi)",
    shortLabel: "DANGER_SCAM",
    tierClass: "tier-danger",
    actionRecommendation: "Jangan angkat telepon, jangan klik tautan atau file APK di WhatsApp, dan blokir segera.",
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
    label: "TIDAK TERINDIKASI SPAM",
    shortLabel: "CLEAN",
    tierClass: "tier-clean",
    actionRecommendation: "Belum ada laporan pelanggaran signifikan atau merupakan kontak resmi terverifikasi. Tetap waspada saat berbagi data sensitif.",
  },
};

export const SCAM_CATEGORIES = {
  PINJOL_DC: {
    code: "PINJOL_DC",
    name: "Pinjol Ilegal & Debt Collector Meresahkan",
    shortName: "Pinjol Ilegal / DC",
    weight: "1.5x",
    description: "Intimidasi kontak darurat, ancaman sebar data pribadi, dan penagihan pinjaman online tidak berizin OJK.",
  },
  APK_SNIFFING: {
    code: "APK_SNIFFING",
    name: "Penipuan Modus File APK (Kurir Paket, Undangan, Surat Tilang)",
    shortName: "Modus File .APK",
    weight: "2.0x",
    description: "Pengiriman malware penyadap SMS OTP berkedok resi kurir ekspedisi, undangan nikah digital, atau surat tilang ETLE.",
  },
  IMPERSONATION: {
    code: "IMPERSONATION",
    name: "Impersonasi / CS Bank, Pajak, & Bea Cukai Palsu",
    shortName: "Impersonasi Instansi",
    weight: "1.8x",
    description: "Penyamaran sebagai Call Center Bank, DJP Pajak, atau petugas Bea Cukai.",
  },
  JUDOL: {
    code: "JUDOL",
    name: "Promosi Judi Online",
    shortName: "Judi Online",
    weight: "1.3x",
    description: "Blast telepon, robocall, dan pesan WhatsApp promosi situs slot/judi daring ilegal.",
  },
  SOCIAL_ENG: {
    code: "SOCIAL_ENG",
    name: "Penipuan Sosial / Hipnotis Telepon",
    shortName: "Rekayasa Sosial",
    weight: "1.8x",
    description: "Kabar darurat keluarga atau rekayasa psikologis pengambilalihan akun.",
  },
  TELEMARKETING: {
    code: "TELEMARKETING",
    name: "Telemarketing / Spam Promosi Agresif",
    shortName: "Telemarketing",
    weight: "1.0x",
    description: "Penawaran KTA, kartu kredit, atau asuransi berulang tanpa persetujuan konsumen.",
  },
  INFO_TAG: {
    code: "INFO_TAG",
    name: "Informasi Layanan / Peran (Non-Penipu)",
    shortName: "Info Layanan",
    weight: "0.0x",
    description: "Tag konteks peran atau layanan (mis. kurir ekspedisi, layanan pelanggan) tanpa menaikkan skor spam.",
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

const MOBILE_PREFIXES = [
  ["+62811", "Telkomsel (Halo)"],
  ["+62812", "Telkomsel (Simpati/Halo)"],
  ["+62813", "Telkomsel (Simpati/Halo)"],
  ["+62821", "Telkomsel (Simpati)"],
  ["+62822", "Telkomsel (Loop/Simpati)"],
  ["+62823", "Telkomsel (AS)"],
  ["+62851", "Telkomsel (by.U / AS)"],
  ["+62852", "Telkomsel (AS)"],
  ["+62853", "Telkomsel (AS)"],
  ["+62814", "Indosat Ooredoo Hutchison"],
  ["+62815", "Indosat Ooredoo Hutchison (Mentari/Matrix)"],
  ["+62816", "Indosat Ooredoo Hutchison (IM3/Matrix)"],
  ["+62855", "Indosat Ooredoo Hutchison (Matrix)"],
  ["+62856", "Indosat Ooredoo Hutchison (IM3)"],
  ["+62857", "Indosat Ooredoo Hutchison (IM3)"],
  ["+62858", "Indosat Ooredoo Hutchison (Mentari)"],
  ["+62895", "Indosat Ooredoo Hutchison (Tri/3)"],
  ["+62896", "Indosat Ooredoo Hutchison (Tri/3)"],
  ["+62897", "Indosat Ooredoo Hutchison (Tri/3)"],
  ["+62898", "Indosat Ooredoo Hutchison (Tri/3)"],
  ["+62899", "Indosat Ooredoo Hutchison (Tri/3)"],
  ["+62817", "XL Axiata"],
  ["+62818", "XL Axiata"],
  ["+62819", "XL Axiata"],
  ["+62859", "XL Axiata"],
  ["+62877", "XL Axiata"],
  ["+62878", "XL Axiata"],
  ["+62831", "XL Axiata (AXIS)"],
  ["+62832", "XL Axiata (AXIS)"],
  ["+62833", "XL Axiata (AXIS)"],
  ["+62838", "XL Axiata (AXIS)"],
  ["+62881", "Smartfren"],
  ["+62882", "Smartfren"],
  ["+62883", "Smartfren"],
  ["+62884", "Smartfren"],
  ["+62885", "Smartfren"],
  ["+62886", "Smartfren"],
  ["+62887", "Smartfren"],
  ["+62888", "Smartfren"],
  ["+62889", "Smartfren"],
];

const PSTN_AREAS = {
  "21": "Jabodetabek",
  "22": "Bandung",
  "24": "Semarang",
  "31": "Surabaya",
  "61": "Medan",
  "251": "Bogor",
  "271": "Solo",
  "274": "Yogyakarta",
  "341": "Malang",
  "361": "Denpasar",
  "411": "Makassar",
  "541": "Samarinda",
  "711": "Palembang",
  "751": "Padang",
  "761": "Pekanbaru",
};

const INTERNATIONAL_CODES = {
  "1": "Amerika Utara (AS/Kanada dan wilayah NANP)",
  "7": "Rusia/Kazakhstan",
  "44": "Britania Raya",
  "60": "Malaysia",
  "61": "Australia",
  "63": "Filipina",
  "65": "Singapura",
  "66": "Thailand",
  "81": "Jepang",
  "82": "Korea Selatan",
  "84": "Vietnam",
  "86": "Tiongkok",
  "91": "India",
  "95": "Myanmar",
  "852": "Hong Kong",
  "855": "Kamboja",
  "856": "Laos",
  "886": "Taiwan",
  "966": "Arab Saudi",
};

/**
 * Memberikan konteks alokasi jaringan (HLR seluler, kode area PSTN, atau kode negara ITU).
 */
export function detectCarrierContext(phoneE164) {
  const phone = String(phoneE164 || "").trim();
  if (["110", "112", "113", "115", "117", "118", "119", "123", "129", "14080"].includes(phone)) {
    return "Layanan Darurat Nasional Indonesia";
  }
  if (phone.length === 7 && phone.startsWith("150")) {
    return "Layanan Nasional Indonesia";
  }
  if (!phone.startsWith("+")) {
    return "Konteks nomor tidak diketahui";
  }
  if (phone.startsWith("+62") && phone.length > 3) {
    for (const [prefix, carrier] of MOBILE_PREFIXES) {
      if (phone.length > prefix.length && phone.startsWith(prefix)) {
        return carrier;
      }
    }
    const national = phone.slice(3);
    for (const len of [3, 2]) {
      if (national.length > len && PSTN_AREAS[national.slice(0, len)]) {
        return `PSTN Indonesia (${PSTN_AREAS[national.slice(0, len)]})`;
      }
    }
    return "Operator Telekomunikasi Indonesia";
  }
  for (const len of [3, 2, 1]) {
    if (phone.length > len + 1 && INTERNATIONAL_CODES[phone.slice(1, len + 1)]) {
      return `Nomor internasional — ${INTERNATIONAL_CODES[phone.slice(1, len + 1)]}; kode negara bukan bukti spam`;
    }
  }
  return "Nomor internasional; kode negara bukan bukti spam";
}

/**
 * Menormalisasi input nomor telepon Indonesia menjadi standar E.164 (+62...),
 * mempertahankan awalan internasional (+...), kode darurat (3-6 digit), serta layanan 150xxxx.
 */
export function normalizeToE164(rawInput) {
  if (!rawInput) return "";
  const trimmed = String(rawInput).trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");

  if (!digits) return "";

  if (hasPlus) {
    return "+" + digits;
  }

  if (digits.length === 7 && digits.startsWith("150")) {
    return digits;
  }

  if (digits.length >= 3 && digits.length <= 6 && !digits.startsWith("0")) {
    return digits;
  }

  if (digits.startsWith("0")) {
    return "+62" + digits.slice(1);
  }

  if (digits.startsWith("62")) {
    return "+" + digits;
  }

  if (digits.startsWith("8") && digits.length >= 8) {
    return "+62" + digits;
  }

  return "+" + digits;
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
