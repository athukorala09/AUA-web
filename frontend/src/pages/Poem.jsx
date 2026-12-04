import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Feather,
  Frown,
  Heart,
  MessageCircle,
  Search,
  Share2,
  Smile,
  Sparkles,
  X,
} from "lucide-react";

import Footer from "../components/Footer";
import OptimizedImage from "../components/OptimizedImage";
import { useReaderAuth } from "../auth/ReaderAuthContext";
import {
  getPoem,
  getPoemImageUrl,
  getPoemPreviews,
  getReactions,
  setReaction,
} from "../api/adminApi";

const POEM_CATEGORIES = [
  "Love",
  "Sadness",
  "Friendship",
  "Life",
  "Motivation",
  "Nature",
  "Adviceable",
];

const REACTION_CLIENT_KEY = "aua-reaction-client-id";

const REACTIONS = [
  { id: "heart", label: "Like", Icon: Heart },
  { id: "smile", label: "Happy", Icon: Smile },
  { id: "frown", label: "Sad", Icon: Frown },
  { id: "sparkles", label: "Inspired", Icon: Sparkles },
];

const getClientId = () => {
  try {
    const existing = localStorage.getItem(REACTION_CLIENT_KEY);

    if (existing) return existing;

    const created =
      globalThis.crypto?.randomUUID?.() ||
      `client-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    localStorage.setItem(REACTION_CLIENT_KEY, created);
    return created;
  } catch {
    return `client-${Date.now()}`;
  }
};

const getPreview = (content) =>
  String(content || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join("\n");

function Poem() {
  const [poems, setPoems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedPoem, setSelectedPoem] = useState(null);
  const [poemLoading, setPoemLoading] = useState(false);
  const [poemError, setPoemError] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [sortBy, setSortBy] = useState("comments");
  const [clientId] = useState(getClientId);
  const [myReactions, setMyReactions] = useState({});
  const [reactionCounts, setReactionCounts] = useState({});
  const [shareMessage, setShareMessage] = useState("");
  const { reader, ready } = useReaderAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await getReactions("poems", clientId);

        if (!cancelled) {
          const counts = data?.counts || {};
          setReactionCounts(counts);
          setMyReactions(data?.mine || {});
          setPoems((current) =>
            current.map((poem) => ({
              ...poem,
              reactionCount: counts[poem._id] || 0,
            }))
          );
          setSelectedPoem((current) =>
            current
              ? { ...current, reactionCount: counts[current._id] || 0 }
              : current
          );
        }
      } catch {
        return;
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 250);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const data = await getPoemPreviews({
          limit: debouncedQuery || selectedCategory ? 0 : 5,
          query: debouncedQuery,
          sort: sortBy,
        });

        if (!cancelled) {
          setPoems(Array.isArray(data.poems) ? data.poems : []);
          setTotal(Number(data.total) || 0);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load poems.");
          setPoems([]);
          setTotal(0);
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
  }, [debouncedQuery, selectedCategory, sortBy]);

  useEffect(() => {
    const match = /^#poem-(.+)$/.exec(window.location.hash);

    if (!match) return;

    const id = match[1];
    let cancelled = false;

    Promise.resolve().then(() => {
      if (cancelled) return;

      setSelectedPoem({ _id: id });
      setPoemLoading(true);
      setPoemError("");

      return getPoem(id)
        .then((poem) => {
          if (!cancelled) {
            setSelectedPoem({ ...poem, hasImage: Boolean(poem.imageUrl) });
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setPoemError(err.message || "Unable to load this poem.");
          }
        })
        .finally(() => {
          if (!cancelled) {
            setPoemLoading(false);
          }
        });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const openPoem = async (poem) => {
    setSelectedPoem({
      ...poem,
      reactionCount: poem.reactionCount ?? reactionCounts[poem._id] ?? 0,
    });
    setPoemLoading(true);
    setPoemError("");

    try {
      const full = await getPoem(poem._id);

      setSelectedPoem((current) => ({
        ...current,
        ...full,
        hasImage: Boolean(full.imageUrl),
        reactionCount:
          reactionCounts[poem._id] ?? full.reactionCount ?? 0,
      }));
    } catch (err) {
      setPoemError(err.message || "Unable to load this poem.");
    } finally {
      setPoemLoading(false);
    }
  };

  const closePoem = () => {
    setSelectedPoem(null);
    setPoemLoading(false);
    setPoemError("");

    if (window.location.hash.startsWith("#poem-")) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }
  };

  useEffect(() => {
    if (!selectedPoem) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closePoem();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedPoem]);

  const filteredPoems = poems.filter((poem) => {
    const matchesCategory =
      !selectedCategory ||
      String(poem.category || "").toLowerCase() === selectedCategory.toLowerCase();

    return matchesCategory;
  });

  const hasActiveFilter = Boolean(debouncedQuery || selectedCategory);
  const visiblePoems =
    hasActiveFilter || showAll ? filteredPoems : filteredPoems.slice(0, 5);

  useEffect(() => {
    if (!shareMessage) return;

    const timer = setTimeout(() => setShareMessage(""), 2500);

    return () => clearTimeout(timer);
  }, [shareMessage]);

  const toggleReaction = async (poem, reactionId) => {
    if (!ready) return;

    if (!reader) {
      navigate("/reader/login?redirect=%2Fpoems");
      return;
    }

    const previous = myReactions[poem._id] || "";
    const next = previous === reactionId ? "" : reactionId;

    setMyReactions((current) => ({ ...current, [poem._id]: next }));

    try {
      const data = await setReaction({
        targetType: "poem",
        targetId: poem._id,
        clientId,
        reaction: next,
      });

      const counts = data?.counts || {};
      const mine = data?.mine || {};
      const count = counts[poem._id] || 0;

      setReactionCounts((current) => ({ ...current, ...counts }));
      setMyReactions((current) => ({ ...current, ...mine }));
      setPoems((current) =>
        current.map((item) =>
          item._id === poem._id ? { ...item, reactionCount: count } : item
        )
      );
      setSelectedPoem((current) =>
        current && current._id === poem._id
          ? { ...current, reactionCount: count }
          : current
      );
    } catch {
      setMyReactions((current) => ({ ...current, [poem._id]: previous }));
    }
  };

  const sharePoem = async (poem) => {
    const url = `${window.location.origin}/poems#poem-${poem._id}`;
    const data = { title: poem.title, text: `Read "${poem.title}" on AUA Poetry`, url };

    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }

      await navigator.clipboard.writeText(url);
      setShareMessage("Poem link copied to clipboard.");
    } catch (error) {
      if (error?.name !== "AbortError") {
        setShareMessage("Unable to share this poem.");
      }
    }
  };

  const handleSeeMore = async () => {
    if (loadingMore || debouncedQuery) return;

    setLoadingMore(true);
    setShowAll(true);

    try {
      const data = await getPoemPreviews({ limit: 0, sort: sortBy });

      if (Array.isArray(data.poems)) {
        setPoems(data.poems);
      }
    } catch {
      setError("Unable to load more poems.");
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="poem-dark-page min-h-screen bg-gradient-to-b from-sky-50 via-white to-slate-50 text-slate-900">
      <section className="poem-dark-hero relative overflow-hidden bg-gradient-to-br from-sky-100 via-blue-50 to-indigo-100 px-6 py-16 text-center sm:py-24">
        <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-white/50 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-blue-200/40 blur-3xl" />

        <div className="relative mx-auto max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/70 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.22em] text-blue-700 shadow-sm backdrop-blur">
            <Feather size={16} />
            AUA Poetry Collection
          </span>

          <h1 className="mt-7 font-serif text-4xl leading-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Discover Our <span className="italic text-blue-600">Poems</span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-slate-600">
            Every poem carries a feeling. Explore words written from the heart
            and soul.
          </p>

          <div className="relative mx-auto mt-9 max-w-xl">
            <Search
              size={20}
              className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by title, author, or poem text..."
              aria-label="Search poems"
              className="w-full rounded-2xl border border-blue-100 bg-white/90 py-4 pl-13 pr-5 text-sm text-slate-800 shadow-lg shadow-blue-900/5 outline-none backdrop-blur transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            />
          </div>

          <div className="mx-auto mt-6 max-w-3xl space-y-3 text-left">
            <div className="flex flex-wrap items-center gap-2">
              <span className="reader-category-label mr-1 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                Category
              </span>
              {["", ...POEM_CATEGORIES].map((category) => (
                <button
                  key={category || "all"}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  aria-pressed={selectedCategory === category}
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                    selectedCategory === category
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-blue-200 bg-white/80 text-blue-700 hover:bg-blue-50"
                  }`}
                >
                  {category || "All"}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="reader-category-label text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                Sort by
              </span>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                aria-label="Sort poems"
                className="reader-sort-select"
              >
                <option value="comments">Most Commented</option>
                <option value="reactions">Most Reacted</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-blue-600">
              Explore Poetry
            </span>
            <h2 className="mt-3 font-serif text-3xl text-slate-900 sm:text-4xl">
              Our Poem Collection
            </h2>
            {debouncedQuery ? (
              <p className="mt-2 text-sm text-slate-500">
                {total} result
                {total === 1 ? "" : "s"} for &ldquo;<span translate="no">{debouncedQuery}</span>&rdquo;
              </p>
            ) : hasActiveFilter ? (
              <p className="mt-2 text-sm text-slate-500">
                {filteredPoems.length} matching
                {filteredPoems.length === 1 ? " poem" : " poems"}
              </p>
            ) : (
              !showAll &&
              total > 5 && (
                <p className="mt-2 text-sm text-slate-500">
                  Top 5 poems with the most{" "}
                  {sortBy === "reactions" ? "reactions" : "comments"}
                </p>
              )
            )}
          </div>

          <Link
            to="/"
            className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-blue-600 transition hover:gap-3 hover:text-blue-800"
          >
            <ArrowLeft size={17} />
            Back Home
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-blue-100 bg-white py-16 text-center text-slate-500 shadow-sm">
            Loading poems...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-100 bg-red-50 py-16 text-center text-red-600">
            {error}
          </div>
        ) : filteredPoems.length === 0 ? (
          <div className="rounded-2xl border border-blue-100 bg-white py-16 text-center text-slate-500 shadow-sm">
            {hasActiveFilter
              ? "No poems match your search or filters."
              : "No poems available yet."}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visiblePoems.map((poem) => {
              const preview = getPreview(poem.content);
              const commentCount =
                poem.commentCount ?? (poem.comments || []).length;
              const poemReactionCount =
                poem.reactionCount ?? reactionCounts[poem._id] ?? 0;

              return (
                <article
                  key={poem._id}
                  className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-sky-100 bg-white text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl"
                >
                  <button
                    type="button"
                    onClick={() => openPoem(poem)}
                    className="flex flex-1 flex-col text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
                  >
                    <div
                      className={`relative h-28 shrink-0 overflow-hidden ${
                        poem.hasImage
                          ? ""
                          : "bg-gradient-to-br from-blue-600 to-indigo-600"
                      }`}
                    >
                      {poem.hasImage && (
                        <OptimizedImage
                          src={getPoemImageUrl(poem._id)}
                          alt=""
                          className="absolute inset-0"
                          imageClassName="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-6">
                      <h3 translate="no" className="font-serif text-2xl leading-snug text-slate-900">
                        {poem.title}
                      </h3>
                      <p className="mt-2 text-sm font-semibold text-blue-600">
                        By <span translate="no">{poem.author}</span>
                      </p>

                      <div className="my-5 h-px bg-slate-100" />

                      <p className="line-clamp-4 whitespace-pre-line font-serif text-[15px] leading-7 text-slate-600">
                        {preview ? <span translate="no">{preview}</span> : "Open to read this poem."}
                      </p>

                      <span className="mt-auto pt-6 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400 transition group-hover:text-blue-600">
                        Read poem &rarr;
                      </span>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-6 py-4">
                    <Link
                      to={`/poems/${poem._id}/comments`}
                      className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700 transition hover:bg-blue-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
                    >
                      <MessageCircle size={15} />
                      {commentCount} Comment
                    </Link>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">
                      <Heart size={14} />
                      {poemReactionCount} {poemReactionCount === 1 ? "React" : "Reacts"}
                    </span>

                    <div className="ml-auto flex items-center gap-1">
                      {REACTIONS.map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleReaction(poem, id)}
                          aria-label={`${label} poem`}
                          aria-pressed={myReactions[poem._id] === id}
                          title={label}
                          className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                            myReactions[poem._id] === id
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-blue-600"
                          }`}
                        >
                          <Icon size={15} />
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => sharePoem(poem)}
                        aria-label="Share poem"
                        title="Share"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                      >
                        <Share2 size={15} />
                      </button>
                    </div>
                  </div>

                </article>
              );
              })}
            </div>

            {!debouncedQuery && !showAll && total > 5 && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  onClick={handleSeeMore}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-6 py-3 text-sm font-bold text-blue-600 shadow-sm transition hover:bg-blue-600 hover:text-white disabled:opacity-60"
                >
                  {loadingMore ? "Loading..." : "See More"}
                  {!loadingMore && <ArrowRight size={17} />}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {selectedPoem && (
        <div
          className="fixed inset-0 z-[1100] flex items-center justify-center overflow-hidden bg-slate-950/70 p-3 backdrop-blur-md sm:p-6"
          onClick={closePoem}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="poem-modal-title"
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl md:h-[min(88vh,720px)] md:flex-row"
          >
            <button
              type="button"
              onClick={closePoem}
              aria-label="Close poem"
              className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-500 shadow-sm transition hover:bg-blue-50 hover:text-blue-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
            >
              <X size={20} />
            </button>

            <div
              className={`relative h-36 shrink-0 overflow-hidden sm:h-52 md:h-full md:w-2/5 ${
                selectedPoem.hasImage
                  ? ""
                  : "bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900"
              }`}
            >
              {selectedPoem.hasImage && (
                <OptimizedImage
                  src={getPoemImageUrl(selectedPoem._id)}
                  alt={`${selectedPoem.title} image`}
                  className="absolute inset-0"
                  imageClassName="h-full w-full object-cover"
                  eager
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/10 to-transparent md:bg-gradient-to-br" />

              <div className="absolute inset-x-0 bottom-0 flex items-end p-6 md:p-9">
                <div>
                  <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-blue-100">
                    <Feather size={14} />
                    AUA Poetry
                  </span>
                  <h2
                    id="poem-modal-title"
                    translate="no"
                    className="mt-3 font-serif text-2xl leading-tight text-white sm:text-3xl md:text-4xl"
                  >
                    {selectedPoem.title || (poemLoading ? "Loading poem..." : "Poem")}
                  </h2>
                  <p className="mt-2 text-sm font-semibold text-blue-100">
                    By{" "}
                    <span translate="no">
                      {selectedPoem.author || (poemLoading ? "..." : "Unknown")}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-6 sm:p-8 md:p-10">
              <div className="flex items-center justify-between gap-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-blue-600">
                  The Poem
                </span>
                {selectedPoem.category && (
                  <span translate="no" className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.15em] text-blue-700">
                    {selectedPoem.category}
                  </span>
                )}
              </div>

              <div className="my-5 h-px shrink-0 bg-gradient-to-r from-blue-200 via-slate-200 to-transparent" />

              <div className="mx-auto min-h-0 w-full max-w-xl flex-1 overflow-y-auto pr-1">
                {poemLoading ? (
                  <div
                    role="status"
                    className="flex h-full min-h-[160px] items-center justify-center gap-3 text-sm font-semibold text-slate-500"
                  >
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-200 border-t-blue-600" />
                    Loading poem...
                  </div>
                ) : poemError ? (
                  <div
                    role="alert"
                    className="flex h-full min-h-[160px] flex-col items-center justify-center gap-2 rounded-2xl border border-red-100 bg-red-50 px-6 py-10 text-center"
                  >
                    <p className="text-sm font-bold text-red-600">
                      {poemError}
                    </p>
                    <p className="text-xs text-red-500">
                      This poem may have been removed or is no longer available.
                    </p>
                  </div>
                ) : (
                  <div
                    translate="no"
                    className="notranslate whitespace-pre-wrap font-serif text-[15px] leading-8 text-slate-700 sm:text-base"
                    style={{ wordBreak: "break-word", overflowWrap: "break-word" }}
                  >
                    {selectedPoem.content || "This poem has no content yet."}
                  </div>
                )}
              </div>

              <div className="mt-4 flex shrink-0 items-center gap-2 border-t border-slate-100 pt-4">
                <span className="mr-1 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-2 text-[11px] font-bold text-blue-700">
                  <Heart size={14} />
                  {selectedPoem.reactionCount ?? reactionCounts[selectedPoem._id] ?? 0}{" "}
                  {(selectedPoem.reactionCount ?? reactionCounts[selectedPoem._id] ?? 0) === 1
                    ? "React"
                    : "Reacts"}
                </span>

                {REACTIONS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleReaction(selectedPoem, id)}
                    aria-label={`${label} poem`}
                    aria-pressed={myReactions[selectedPoem._id] === id}
                    title={label}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                      myReactions[selectedPoem._id] === id
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-blue-600"
                    }`}
                  >
                    <Icon size={16} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => sharePoem(selectedPoem)}
                  aria-label="Share poem"
                  title="Share"
                  className="ml-auto inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-600 transition hover:border-blue-300 hover:text-blue-600"
                >
                  <Share2 size={15} />
                  Share
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {shareMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-[1200] -translate-x-1/2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xl"
        >
          {shareMessage}
        </div>
      )}

      <Footer tagline="Poems written from the heart." />
    </div>
  );
}

export default Poem;
