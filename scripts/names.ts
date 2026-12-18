// Hindi + Marathi spellings for the landmarks and named lanes used for zone names.
// Hand-written (OSM has no hi/mr names for most of these). Used by seed.ts and localize-names.ts.

export const PLACE_NAMES: Record<string, { hi: string; mr: string }> = {
  "Sawali Ortho Hospital": { hi: "सावली ऑर्थो हॉस्पिटल", mr: "सावली ऑर्थो हॉस्पिटल" },
  "Shankar Nagar Square": { hi: "शंकर नगर चौक", mr: "शंकर नगर चौक" },
  "Sai Eye Hospital": { hi: "साई आई हॉस्पिटल", mr: "साई आय हॉस्पिटल" },
  "Matru Sewa Sangh": { hi: "मातृ सेवा संघ", mr: "मातृ सेवा संघ" },
  "CAFE-HOLICS": { hi: "कैफ़ेहॉलिक्स", mr: "कॅफेहॉलिक्स" },
  "Sudama Talkies": { hi: "सुदामा टॉकीज़", mr: "सुदामा टॉकीज" },
  "Atlanta Computer Institute": { hi: "अटलांटा कंप्यूटर इंस्टिट्यूट", mr: "अटलांटा कॉम्प्युटर इन्स्टिट्यूट" },
  "Alankar Movie Theatre": { hi: "अलंकार थिएटर", mr: "अलंकार थिएटर" },
  "Rathi Hospital, Nagpur": { hi: "राठी हॉस्पिटल", mr: "राठी हॉस्पिटल" },
  "Institute of Engineers": { hi: "इंस्टिट्यूशन ऑफ़ इंजीनियर्स", mr: "इन्स्टिट्यूशन ऑफ इंजिनिअर्स" },
  "Smriti Square": { hi: "स्मृति चौक", mr: "स्मृती चौक" },
  "Tuli International": { hi: "तुली इंटरनेशनल", mr: "तुली इंटरनॅशनल" },
  "Shanti Mohan Hospital": { hi: "शांति मोहन हॉस्पिटल", mr: "शांती मोहन हॉस्पिटल" },
  "Haldiram's": { hi: "हल्दीराम", mr: "हल्दीराम" },
  "VCA Square": { hi: "वीसीए चौक", mr: "व्हीसीए चौक" },
  "Ajit Clinic": { hi: "अजित क्लिनिक", mr: "अजित क्लिनिक" },
  "Dr. Jawad E.N.T Clinic": { hi: "डॉ. जवाद ईएनटी क्लिनिक", mr: "डॉ. जवाद ईएनटी क्लिनिक" },
  "Tuta Bagicha": { hi: "टूटा बगीचा", mr: "टूटा बगीचा" },
  "Liberty Square": { hi: "लिबर्टी चौक", mr: "लिबर्टी चौक" },
  "Golchha Marg Police Chowky": { hi: "गोलछा मार्ग पुलिस चौकी", mr: "गोलछा मार्ग पोलीस चौकी" },
  "Sitabuldi Fort": { hi: "सीताबर्डी किला", mr: "सीताबर्डी किल्ला" },
  "Adil Homeo Heart Care Centre": { hi: "आदिल होमियो हार्ट केयर सेंटर", mr: "आदिल होमिओ हार्ट केअर सेंटर" },
  "Mahatma Gandhi Statue": { hi: "महात्मा गांधी प्रतिमा", mr: "महात्मा गांधी पुतळा" },
  "Cotton Market": { hi: "कॉटन मार्केट", mr: "कॉटन मार्केट" },
  "Sitabuldi": { hi: "सीताबर्डी", mr: "सीताबर्डी" },
  "Manas Chowk": { hi: "मानस चौक", mr: "मानस चौक" },
  "Maha Bank Square": { hi: "महा बैंक चौक", mr: "महा बँक चौक" },
  "Variety Square": { hi: "वैरायटी चौक", mr: "व्हरायटी चौक" },
  "Jhansi Rani Square": { hi: "झांसी रानी चौक", mr: "झाशी राणी चौक" },
};

/** Lanes that have their own street name in OSM. */
export const LANE_NAMES: Record<string, { hi: string; mr: string }> = {
  "Pakodewala Gali": { hi: "पकौड़ेवाला गली", mr: "पकोडेवाला गल्ली" },
  "Dadasaheb Karnewar Road": { hi: "दादासाहेब करनेवार मार्ग", mr: "दादासाहेब करनेवार मार्ग" },
  "Modi Number 3": { hi: "मोदी नंबर 3", mr: "मोदी नंबर 3" },
  "Modi Number 2": { hi: "मोदी नंबर 2", mr: "मोदी नंबर 2" },
  "Dattaji Didodkar Marg": { hi: "दत्ताजी डिडोडकर मार्ग", mr: "दत्ताजी डिडोडकर मार्ग" },
};

/** Localized names for a zone given its English lane name (if any) or landmark. */
export function localizedZoneNames(laneName: string | null, landmark: string | null, suffix = "") {
  if (laneName) {
    const n = LANE_NAMES[laneName];
    return { hi: (n?.hi ?? laneName) + suffix, mr: (n?.mr ?? laneName) + suffix };
  }
  if (landmark) {
    const p = PLACE_NAMES[landmark];
    return { hi: `${p?.hi ?? landmark} के पास गली${suffix}`, mr: `${p?.mr ?? landmark} जवळील गल्ली${suffix}` };
  }
  return null;
}
