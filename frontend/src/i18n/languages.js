export const STORAGE_KEY = "aua-language";

export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "si", label: "Sinhala" },
  { code: "ta", label: "Tamil" },
  { code: "hi", label: "Hindi" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "es", label: "Spanish" },
];

const CACHE_KEY = "aua-i18n-cache";

export function loadDictionary() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch {
    return {};
  }
}

export function saveDictionary(dictionary) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(dictionary));
  } catch {
    return;
  }
}

export function splitBrand(text) {
  return String(text).split(/(AUA)/g).filter(Boolean);
}

export async function translateBatch(texts, language) {
  const query = texts.join("\n");
  const gtxParams = new URLSearchParams({
    client: "gtx",
    sl: "en",
    tl: language,
    dt: "t",
  });
  gtxParams.append("q", query);

  try {
    const response = await fetch(
      `https://translate.googleapis.com/translate_a/single?${gtxParams.toString()}`,
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();
    const translated = (data?.[0] || [])
      .map((part) => (Array.isArray(part) ? part[0] || "" : ""))
      .join("")
      .split("\n");

    return texts.map((text, index) => translated[index] || text);
  } catch {
    const fallbackParams = new URLSearchParams({
      client: "dict-chrome-ex",
      sl: "en",
      tl: language,
    });
    fallbackParams.append("q", query);

    const response = await fetch(
      `https://clients5.google.com/translate_a/t?${fallbackParams.toString()}`,
    );
    if (!response.ok) {
      throw new Error(`Google Translate request failed: ${response.status}`);
    }

    const data = await response.json();
    const translated = String(data?.[0] || "").split("\n");

    return texts.map((text, index) => translated[index] || text);
  }
}
