import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Feather,
  Quote as QuoteIcon,
  Share2,
} from "lucide-react";

import Footer from "../components/Footer";
import { getImageUrl, getQuotes } from "../api/adminApi";

const DARK_MODE_STORAGE_KEY = "aua-dark-mode";

const FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=600&q=80",
];

const readDarkMode = () => {
  try {
    return localStorage.getItem(DARK_MODE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
};

const saveDarkMode = (enabled) => {
  try {
    localStorage.setItem(DARK_MODE_STORAGE_KEY, String(enabled));
  } catch {
    return false;
  }

  return true;
};

const quoteText = (quote) => `“${quote.text}” — ${quote.author}`;

function Quotes() {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [darkMode, setDarkMode] = useState(readDarkMode);

  useEffect(() => {
    document.body.classList.toggle("dark-mode", darkMode);

    return () => document.body.classList.remove("dark-mode");
  }, [darkMode]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const data = await getQuotes();

        if (!cancelled) {
          setQuotes(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load quotes.");
          setQuotes([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!copiedId) return;

    const timer = setTimeout(() => setCopiedId(""), 2000);

    return () => clearTimeout(timer);
  }, [copiedId]);

  useEffect(() => {
    if (!shareMessage) return;

    const timer = setTimeout(() => setShareMessage(""), 2500);

    return () => clearTimeout(timer);
  }, [shareMessage]);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    saveDarkMode(next);
  };

  const copyQuote = async (quote) => {
    const id = quote._id || quote.text;

    try {
      await navigator.clipboard.writeText(quoteText(quote));
      setCopiedId(id);
      setShareMessage("Quote copied to clipboard.");
    } catch {
      setShareMessage("Unable to copy this quote.");
    }
  };

  const shareQuote = async (quote) => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: "A Quote from AUA",
          text: quoteText(quote),
          url: window.location.href,
        });
        return;
      }

      await navigator.clipboard.writeText(
        `${quoteText(quote)}\n${window.location.href}`
      );
      setShareMessage("Quote link copied to clipboard.");
    } catch (error) {
      if (error?.name !== "AbortError") {
        setShareMessage("Unable to share this quote.");
      }
    }
  };

  return (
    <div className="about-page quotes-page quotes-dark-page">
      <button
        type="button"
        className="dark-mode-toggle"
        onClick={toggleDarkMode}
        aria-pressed={darkMode}
      >
        Dark Mode: {darkMode ? "ON" : "OFF"}
      </button>

      <section className="about-hero quotes-hero">
        <Feather size={45} />

        <span>WORDS TO LIVE BY</span>

        <h1>
          Quotes <span>Corner</span>
        </h1>

        <p>
          A small collection of lines made for quiet moments.
        </p>
      </section>

      <section className="quotes-section">
        {loading ? (
          <p className="quotes-status">Loading quotes...</p>
        ) : error ? (
          <p className="quotes-status">{error}</p>
        ) : quotes.length === 0 ? (
          <p className="quotes-status">No quotes yet.</p>
        ) : (
          <div className="quotes-grid">
            {quotes.map((quote, index) => {
              const id = quote._id || quote.text;
              const image =
                getImageUrl(quote.imageUrl) ||
                FALLBACK_IMAGES[index % FALLBACK_IMAGES.length];

              return (
                <article className="quote-card" key={id}>
                  <img
                    className="quote-card-image"
                    src={image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="quote-card-shade" />

                  {quote.category && (
                    <span className="quote-card-category" translate="no">{quote.category}</span>
                  )}

                  <div className="quote-card-content notranslate" translate="no">
                    <QuoteIcon size={30} className="quote-card-mark" />
                    <blockquote>{quote.text}</blockquote>
                    <p className="quote-card-author">&mdash; {quote.author}</p>
                  </div>

                  <div className="quote-card-actions">
                    <button
                      type="button"
                      onClick={() => copyQuote(quote)}
                      aria-label="Copy quote"
                      title="Copy quote"
                    >
                      {copiedId === id ? <Check size={16} /> : <Copy size={16} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => shareQuote(quote)}
                      aria-label="Share quote"
                      title="Share quote"
                    >
                      <Share2 size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {shareMessage && (
        <div role="status" className="quote-toast">
          {shareMessage}
        </div>
      )}

      <Footer tagline="Words that stay with you." />
    </div>
  );
}

export default Quotes;
