import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LanguageContext } from "./LanguageContext";
import {
  LANGUAGES,
  LOCAL_TRANSLATIONS,
  STORAGE_KEY,
  loadDictionary,
  saveDictionary,
  splitBrand,
  translateBatch,
} from "./languages";

export default function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const stored = localStorage.getItem(STORAGE_KEY) || "en";
    return LANGUAGES.some((item) => item.code === stored) ? stored : "en";
  });
  const [dictionary, setDictionary] = useState(() => loadDictionary());
  const queueRef = useRef([]);
  const pendingRef = useRef(new Set());
  const timerRef = useRef(null);

  const flush = useCallback(async () => {
    const batch = queueRef.current.splice(0, 80);
    if (!batch.length) return;

    const targetLanguage = batch[0].language;
    const texts = batch.map((item) => item.text);

    try {
      const results = await translateBatch(texts, targetLanguage);
      setDictionary((previous) => {
        const next = { ...previous };
        batch.forEach((item, index) => {
          next[item.key] = results[index] || item.text;
        });
        saveDictionary(next);
        return next;
      });
    } catch {
      setDictionary((previous) => {
        const next = { ...previous };
        batch.forEach((item) => {
          next[item.key] = item.text;
        });
        return next;
      });
    } finally {
      batch.forEach((item) => pendingRef.current.delete(item.key));
    }
  }, []);

  const enqueue = useCallback(
    (text, targetLanguage) => {
      if (!text || targetLanguage === "en" || text === "AUA") return;
      const key = `${targetLanguage}:${text}`;
      if (dictionary[key] || pendingRef.current.has(key)) return;

      pendingRef.current.add(key);
      queueRef.current.push({ key, text, language: targetLanguage });

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, 50);
    },
    [dictionary, flush],
  );

  const setLanguage = useCallback((code) => {
    if (!LANGUAGES.some((item) => item.code === code)) return;
    localStorage.setItem(STORAGE_KEY, code);
    setLanguageState(code);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (queueRef.current.length && !timerRef.current) {
      timerRef.current = setTimeout(flush, 50);
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [flush]);

  const t = useCallback(
    (value) => {
      if (typeof value !== "string" || !value.trim()) return value;
      if (language === "en") return value;

      return splitBrand(value)
        .map((part) => {
          if (part === "AUA") return part;
          const leading = part.match(/^\s*/)[0];
          const trailing = part.match(/\s*$/)[0];
          const core = part.slice(leading.length, part.length - trailing.length);
          if (!core) return part;

          const key = `${language}:${core}`;
          const local = LOCAL_TRANSLATIONS[language]?.[core];
          if (local) return leading + local + trailing;
          if (dictionary[key]) return leading + dictionary[key] + trailing;
          enqueue(core, language);
          return part;
        })
        .join("");
    },
    [dictionary, enqueue, language],
  );

  const value = useMemo(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}
