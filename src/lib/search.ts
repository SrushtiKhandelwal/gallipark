// Turns a typed or spoken query ("सीताबर्डी के पास पार्किंग", "Dharampeth madhe parking",
// "near Variety Square") into a pilot area. Works for English, Hindi and Marathi.

export type AreaId = "sitabuldi" | "dharampeth" | "sadar";

const AREA_ALIASES: Record<AreaId, string[]> = {
  sitabuldi: [
    "sitabuldi", "sitabardi", "sitaburdi", "buldi", "बर्डी", "सीताबर्डी", "सीताबडी", "सिताबर्डी", "सीता बर्डी",
    "variety square", "variety", "वैरायटी", "व्हरायटी", "zero mile", "झिरो माइल", "जीरो माइल", "munje chowk", "मुंजे",
    "jhansi rani", "झांसी रानी", "झाशी राणी", "modi number", "मोदी नंबर", "maha bank", "cotton market", "कॉटन मार्केट", "manas chowk",
  ],
  dharampeth: [
    "dharampeth", "dharmpeth", "dharampet", "धरमपेठ", "धरमपेट", "धर्मपेठ", "shankar nagar", "शंकर नगर", "शंकरनगर",
    "laxmi bhuvan", "लक्ष्मी भुवन", "ambazari", "अंबाझरी", "अंबाझरी", "west high court", "alankar", "अलंकार", "sudama", "सुदामा",
  ],
  sadar: [
    "sadar", "sadar bazaar", "sadar bazar", "सदर", "liberty", "लिबर्टी", "smriti", "स्मृति", "vca", "mount road", "माउंट रोड",
    "माउंट रोड", "gandhi chowk", "गांधी चौक", "haldiram", "हल्दीराम", "civil lines", "सिविल लाइन्स", "सिव्हिल लाईन्स",
  ],
};

/** Best-matching pilot area for a query, or null. */
export function matchArea(query: string): AreaId | null {
  const q = query.toLowerCase().normalize("NFC");
  let best: { id: AreaId; len: number } | null = null;
  for (const [id, aliases] of Object.entries(AREA_ALIASES) as [AreaId, string[]][]) {
    for (const a of aliases) {
      if (q.includes(a.toLowerCase()) && (!best || a.length > best.len)) best = { id, len: a.length };
    }
  }
  return best?.id ?? null;
}

/** Nagpur place names to boost speech recognition (Sarvam `keyterms`, max 50). */
export const SPEECH_KEYTERMS = [
  "Sitabuldi", "Dharampeth", "Sadar", "Variety Square", "Zero Mile", "Jhansi Rani Square", "Munje Chowk",
  "Shankar Nagar", "Laxmi Bhuvan", "Ambazari", "Liberty Square", "Mount Road", "Modi Number", "Cotton Market",
  "सीताबर्डी", "धरमपेठ", "सदर", "पार्किंग", "गली", "गल्ली",
];
