import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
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
import {
  addNovelComment,
  getNovel,
  getNovelComments,
  getNovelCoverUrl,
  getNovelPreviews,
  getReactions,
  setReaction,
} from "../api/adminApi";

const NOVEL_CATEGORIES = [
  "Romantic",
  "Sadness",
  "Fantasy",
  "Horror",
  "mysterious",
  "crime",
  "Nature",
  "Adventure",
];

const REACTION_CLIENT_KEY = "aua-reaction-client-id";
const DARK_MODE_STORAGE_KEY = "aua-dark-mode";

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

const WORDS_PER_PAGE = 400;

const splitChapterPages = (content) => {
  const paragraphs = String(content || "")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  const pages = [];
  let current = [];
  let currentWords = 0;

  const pushCurrent = () => {
    if (current.length > 0) {
      pages.push(current.join("\n\n"));
      current = [];
      currentWords = 0;
    }
  };

  paragraphs.forEach((paragraph) => {
    const words = paragraph.split(/\s+/).filter(Boolean);

    if (currentWords + words.length > WORDS_PER_PAGE) {
      pushCurrent();
    }

    if (words.length > WORDS_PER_PAGE) {
      for (let index = 0; index < words.length; index += WORDS_PER_PAGE) {
        pages.push(words.slice(index, index + WORDS_PER_PAGE).join(" "));
      }
      return;
    }

    current.push(paragraph);
    currentWords += words.length;
  });

  pushCurrent();

  return pages.length > 0 ? pages : [""];
};

const buildReaderPages = (novel) => {
  if (!novel) return [];

  const description = String(novel.description || "").trim();
  const chapters = novel.chapters || [];

  if (description) {
    return splitChapterPages(description).map((content) => ({
      title: "",
      content,
    }));
  }

  const pages = [];

  chapters.forEach((chapter) => {
    const parts = splitChapterPages(chapter.content);

    parts.forEach((content, index) => {
      pages.push({
        title:
          parts.length > 1
            ? `${chapter.title} (${index + 1}/${parts.length})`
            : chapter.title,
        content,
      });
    });
  });

  return pages;
};

const formatCommentTime = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const latestComments = (comments, limit = 2) =>
  [...comments]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, limit);

function Novel() {
  const [novels, setNovels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [commentsByNovel, setCommentsByNovel] = useState({});
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedNovel, setSelectedNovel] = useState(null);
  const [reading, setReading] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [commentName, setCommentName] = useState("");
  const [commentText, setCommentText] = useState("");
  const [commentSaving, setCommentSaving] = useState(false);
  const [commentError, setCommentError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [sortBy, setSortBy] = useState("comments");
  const [clientId] = useState(getClientId);
  const [myReactions, setMyReactions] = useState({});
  const [reactionCounts, setReactionCounts] = useState({});
  const [shareMessage, setShareMessage] = useState("");
  const [darkMode, setDarkMode] = useState(readDarkMode);

  useEffect(() => {
    document.body.classList.toggle("dark-mode", darkMode);

    return () => document.body.classList.remove("dark-mode");
  }, [darkMode]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await getReactions("novels", clientId);

        if (!cancelled) {
          const counts = data?.counts || {};
          setReactionCounts(counts);
          setMyReactions(data?.mine || {});
          setNovels((current) =>
            current.map((novel) => ({
              ...novel,
              reactionCount: counts[novel._id] || 0,
            }))
          );
          setSelectedNovel((current) =>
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

  const openNovel = async (novel) => {
    setSelectedNovel(novel);
    setReading(false);
    setPageIndex(0);
    setCommentName("");
    setCommentText("");
    setCommentError("");

    try {
      const [fullNovel, comments] = await Promise.all([
        getNovel(novel._id),
        getNovelComments(novel._id),
      ]);

      setSelectedNovel((current) =>
        current && current._id === novel._id
          ? {
              ...fullNovel,
              hasCover: current.hasCover ?? Boolean(fullNovel.coverImage),
            }
          : current,
      );
      setCommentsByNovel((current) => ({
        ...current,
        [novel._id]: Array.isArray(comments) ? comments : [],
      }));
    } catch {
      setCommentsByNovel((current) => ({
        ...current,
        [novel._id]: current[novel._id] || [],
      }));
    }
  };

  const closeNovel = () => {
    setSelectedNovel(null);
    setReading(false);

    if (window.location.hash.startsWith("#novel-")) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }
  };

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
        const data = await getNovelPreviews({
          limit: debouncedQuery || selectedCategory ? 0 : 5,
          query: debouncedQuery,
          sort: sortBy,
        });

        if (!cancelled) {
          setNovels(Array.isArray(data.novels) ? data.novels : []);
          setTotal(Number(data.total) || 0);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load novels.");
          setNovels([]);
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
    const match = /^#novel-(.+)$/.exec(window.location.hash);

    if (!match) return;

    const timer = setTimeout(() => openNovel({ _id: match[1] }), 0);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!selectedNovel) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (reading) {
          setReading(false);
        } else {
          closeNovel();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedNovel, reading]);

  const sortedNovels = useMemo(
    () =>
      [...novels].sort(
        (a, b) =>
          (b.commentCount ?? (commentsByNovel[b._id] || []).length) -
          (a.commentCount ?? (commentsByNovel[a._id] || []).length),
      ),
    [novels, commentsByNovel],
  );

  const hasActiveFilter = Boolean(debouncedQuery || selectedCategory);

  const filteredNovels = useMemo(
    () =>
      sortedNovels.filter(
        (novel) =>
          !selectedCategory ||
          String(novel.category || "").toLowerCase() ===
            selectedCategory.toLowerCase(),
      ),
    [sortedNovels, selectedCategory],
  );

  const visibleNovels = filteredNovels;

  const readerPages = useMemo(
    () => (selectedNovel ? buildReaderPages(selectedNovel) : []),
    [selectedNovel],
  );
  const currentPage = readerPages[pageIndex];
  const selectedComments = selectedNovel
    ? commentsByNovel[selectedNovel._id] || []
    : [];
  const chapterCount = selectedNovel
    ? (selectedNovel.chapterCount ?? (selectedNovel.chapters || []).length)
    : 0;

  const handleSeeMore = async () => {
    if (loadingMore || debouncedQuery || novels.length >= total) return;

    setLoadingMore(true);

    try {
      const data = await getNovelPreviews({
        skip: novels.length,
        limit: 5,
        sort: sortBy,
      });

      if (Array.isArray(data.novels)) {
        setNovels((current) => [...current, ...data.novels]);
      }

      if (typeof data.total === "number") {
        setTotal(data.total);
      }

      setLoadingMore(false);
    } catch {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (!shareMessage) return;

    const timer = setTimeout(() => setShareMessage(""), 2500);

    return () => clearTimeout(timer);
  }, [shareMessage]);

  const toggleReaction = async (novel, reactionId) => {
    const previous = myReactions[novel._id] || "";
    const next = previous === reactionId ? "" : reactionId;

    setMyReactions((current) => ({ ...current, [novel._id]: next }));

    try {
      const data = await setReaction({
        targetType: "novel",
        targetId: novel._id,
        clientId,
        reaction: next,
      });

      const counts = data?.counts || {};
      const mine = data?.mine || {};
      const count = counts[novel._id] || 0;

      setReactionCounts((current) => ({ ...current, ...counts }));
      setMyReactions((current) => ({ ...current, ...mine }));
      setNovels((current) =>
        current.map((item) =>
          item._id === novel._id ? { ...item, reactionCount: count } : item
        )
      );
      setSelectedNovel((current) =>
        current && current._id === novel._id
          ? { ...current, reactionCount: count }
          : current
      );
    } catch {
      setMyReactions((current) => ({ ...current, [novel._id]: previous }));
    }
  };

  const shareNovel = async (novel) => {
    const url = `${window.location.origin}/novels#novel-${novel._id}`;
    const data = {
      title: novel.title,
      text: `Read "${novel.title}" on AUA Stories`,
      url,
    };

    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }

      await navigator.clipboard.writeText(url);
      setShareMessage("Novel link copied to clipboard.");
    } catch (error) {
      if (error?.name !== "AbortError") {
        setShareMessage("Unable to share this novel.");
      }
    }
  };

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    saveDarkMode(next);
  };

  const startReading = () => {
    setReading(true);
    setPageIndex(0);
  };

  const handleCommentSubmit = async (event) => {
    event.preventDefault();

    if (!selectedNovel) return;

    if (!commentName.trim() || !commentText.trim()) {
      setCommentError("Please enter your name and a comment.");
      return;
    }

    setCommentSaving(true);
    setCommentError("");

    try {
      const created = await addNovelComment(selectedNovel._id, {
        userName: commentName.trim(),
        text: commentText.trim(),
      });

      setCommentsByNovel((current) => ({
        ...current,
        [selectedNovel._id]: [
          ...(current[selectedNovel._id] || []),
          created,
        ],
      }));
      setNovels((current) =>
        current.map((novel) =>
          novel._id === selectedNovel._id
            ? { ...novel, commentCount: (novel.commentCount || 0) + 1 }
            : novel,
        ),
      );
      setCommentText("");
    } catch (err) {
      setCommentError(err.message || "Unable to add comment.");
    } finally {
      setCommentSaving(false);
    }
  };

  return (
    <div className="novel-page">
      <button
        type="button"
        className="dark-mode-toggle"
        onClick={toggleDarkMode}
        aria-pressed={darkMode}
      >
        Dark Mode: {darkMode ? "ON" : "OFF"}
      </button>

      <section className="novel-hero">
        <span className="novel-label">
          <BookOpen size={17} />
          AUA STORY COLLECTION
        </span>

        <h1>
          Discover Our <span>Novels</span>
        </h1>

        <p>
          Every novel is a new journey.
          Discover stories, emotions and unforgettable characters.
        </p>

        <div className="novel-search">
          <Search size={19} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title, author, or words..."
            aria-label="Search novels"
          />
        </div>

        <div className="mx-auto mt-6 max-w-3xl space-y-3 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="reader-category-label mr-1 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
              Category
            </span>
            {["", ...NOVEL_CATEGORIES].map((category) => (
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
                aria-label="Sort novels"
                className="reader-sort-select"
              >
                <option value="comments">Most Commented</option>
                <option value="reactions">Most Reacted</option>
              </select>
            </div>
          </div>
        </section>

        <section className="novel-collection">
        <div className="novel-heading">
          <div>
            <span>EXPLORE STORIES</span>
            <h2>Our Novel Collection</h2>
            {debouncedQuery ? (
              <p className="novel-result-count">
                {filteredNovels.length} result
                {filteredNovels.length === 1 ? "" : "s"} for &ldquo;<span translate="no">{debouncedQuery}</span>&rdquo;
              </p>
            ) : hasActiveFilter ? (
              <p className="novel-result-count">
                {filteredNovels.length} matching
                {filteredNovels.length === 1 ? " novel" : " novels"}
              </p>
            ) : (
              novels.length < total && (
                <p className="novel-result-count">
                  Top 5 novels with the most{" "}
                  {sortBy === "reactions" ? "reactions" : "comments"}
                </p>
              )
            )}
          </div>

          <Link to="/" className="back-home">
            <ArrowLeft size={17} />
            Back Home
          </Link>
        </div>

        {loading ? (
          <p className="collection-message">Loading novels...</p>
        ) : error ? (
          <p className="collection-message">{error}</p>
        ) : visibleNovels.length === 0 ? (
          <p className="collection-message">
            {debouncedQuery
              ? "No novels match your search or filters."
              : "No novels available yet."}
          </p>
        ) : (
          <>
            <div className="novel-grid">
              {visibleNovels.map((novel) => {
                const novelCommentCount =
                  novel.commentCount ?? (commentsByNovel[novel._id] || []).length;
                const novelReactionCount =
                  novel.reactionCount ?? reactionCounts[novel._id] ?? 0;

                return (
                  <article className="novel-card" key={novel._id}>
                    <button
                      type="button"
                      className="novel-card-main"
                      onClick={() => openNovel(novel)}
                    >
                      <div className="novel-cover">
                        {novel.hasCover && (
                          <img
                            className="novel-cover-img"
                            src={getNovelCoverUrl(novel._id)}
                            alt={`${novel.title} cover`}
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                      </div>

                      <div className="novel-details">
                        <span className="novel-category" translate="no">
                          {novel.category}
                        </span>

                        <h3 translate="no">{novel.title}</h3>

                        <p translate="no">{novel.synopsis || novel.description}</p>
                      </div>
                    </button>

                    <div className="novel-bottom">
                      <span className="novel-status">
                        <span translate="no">{novel.author}</span> &middot;{" "}
                        {novel.chapterCount ?? (novel.chapters || []).length} chapters
                      </span>
                      <button
                        type="button"
                        className="novel-read-btn"
                        onClick={() => openNovel(novel)}
                      >
                        View Details
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 px-6 py-4">
                      <Link
                        to={`/novels/${novel._id}/comments`}
                        className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700 transition hover:bg-blue-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
                      >
                        <MessageCircle size={15} />
                        {novelCommentCount} Comment
                      </Link>

                      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">
                        <Heart size={14} />
                        {novelReactionCount}{" "}
                        {novelReactionCount === 1 ? "React" : "Reacts"}
                      </span>

                      {REACTIONS.map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleReaction(novel, id)}
                          aria-label={`${label} novel`}
                          aria-pressed={myReactions[novel._id] === id}
                          title={label}
                          className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                            myReactions[novel._id] === id
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-blue-600"
                          }`}
                        >
                          <Icon size={15} />
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => shareNovel(novel)}
                        aria-label="Share novel"
                        title="Share"
                        className="ml-auto flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                      >
                        <Share2 size={15} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {!hasActiveFilter && novels.length < total && (
              <div className="novel-see-more-wrap">
                <button
                  type="button"
                  className="novel-see-more"
                  onClick={handleSeeMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? "Loading..." : "See More"}
                  {!loadingMore && <ArrowRight size={17} />}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {selectedNovel && (
        <div
          className="novel-modal-overlay"
          onClick={closeNovel}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="novel-modal-title"
            className={reading ? "novel-modal novel-modal-reader" : "novel-modal"}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="novel-modal-close"
              onClick={closeNovel}
              aria-label="Close novel"
            >
              <X size={20} />
            </button>

            {!reading ? (
              <>
                {selectedNovel.hasCover && (
                  <img
                    className="novel-modal-image"
                    src={getNovelCoverUrl(selectedNovel._id)}
                    alt={`${selectedNovel.title} cover`}
                    loading="lazy"
                    decoding="async"
                  />
                )}

                <span className="novel-category" translate="no">{selectedNovel.category}</span>
                <h2 id="novel-modal-title" translate="no">{selectedNovel.title}</h2>
                <p className="novel-modal-author">
                  By <span translate="no">{selectedNovel.author}</span>
                </p>

                <div className="novel-modal-synopsis">
                  <h3>Intro / Synopsis</h3>
                  <p>
                    {(selectedNovel.synopsis || selectedNovel.description) ? (
                      <span translate="no">
                        {selectedNovel.synopsis || selectedNovel.description}
                      </span>
                    ) : (
                      "No synopsis yet."
                    )}
                  </p>
                </div>

                <div className="novel-modal-meta">
                  <span>{chapterCount} chapters</span>
                  <span>
                    <MessageCircle size={14} />
                    Comment
                  </span>
                </div>

                <div className="novel-modal-actions">
                  <button
                    type="button"
                    className="novel-read-btn"
                    onClick={startReading}
                  >
                    Read Me
                    <ArrowRight size={15} />
                  </button>
                  <Link
                    to={`/novels/${selectedNovel._id}/comments`}
                    className="novel-comment-link"
                    onClick={closeNovel}
                  >
                    All comments
                  </Link>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-5">
                  <span className="novel-comment-count mr-1">
                    <Heart size={14} />
                    {selectedNovel.reactionCount ?? reactionCounts[selectedNovel._id] ?? 0}{" "}
                    {(selectedNovel.reactionCount ?? reactionCounts[selectedNovel._id] ?? 0) === 1
                      ? "React"
                      : "Reacts"}
                  </span>

                  {REACTIONS.map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleReaction(selectedNovel, id)}
                      aria-label={`${label} novel`}
                      aria-pressed={myReactions[selectedNovel._id] === id}
                      title={label}
                      className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                        myReactions[selectedNovel._id] === id
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-blue-600"
                      }`}
                    >
                      <Icon size={16} />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => shareNovel(selectedNovel)}
                    className="ml-auto inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-blue-300 hover:text-blue-600"
                  >
                    <Share2 size={15} />
                    Share
                  </button>
                </div>

                <div className="novel-detail-comments">
                  <h3>Comments</h3>

                  <form
                    className="novel-comment-form"
                    onSubmit={handleCommentSubmit}
                  >
                    <input
                      type="text"
                      value={commentName}
                      onChange={(event) => setCommentName(event.target.value)}
                      placeholder="Your name"
                      maxLength={80}
                      aria-label="Your name"
                    />
                    <textarea
                      value={commentText}
                      onChange={(event) => setCommentText(event.target.value)}
                      placeholder="Write a comment..."
                      rows={2}
                      maxLength={1000}
                      aria-label="Comment"
                    />
                    {commentError && (
                      <p className="novel-comment-error">{commentError}</p>
                    )}
                    <button type="submit" disabled={commentSaving}>
                      {commentSaving ? "Posting..." : "Post Comment"}
                    </button>
                  </form>

                  {selectedComments.length > 0 ? (
                    <div className="novel-comment-list">
                      {latestComments(selectedComments).map((comment) => (
                        <div className="novel-comment-item" key={comment._id} translate="no">
                          <div>
                            <strong>{comment.userName}</strong>
                            <span>{formatCommentTime(comment.createdAt)}</span>
                          </div>
                          <p>{comment.text}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="novel-modal-empty">
                      No comments yet. Be the first.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="novel-book">
                <div className="novel-book-topbar">
                  <button
                    type="button"
                    className="novel-back-details"
                    onClick={() => setReading(false)}
                  >
                    <ArrowLeft size={15} />
                    Back to details
                  </button>
                  <span className="novel-book-author">
                    By <span translate="no">{selectedNovel.author}</span>
                  </span>
                </div>

                <div className="novel-book-page">
                  <span className="novel-category" translate="no">{selectedNovel.category}</span>
                  <h2 id="novel-modal-title" className="novel-book-title" translate="no">
                    {selectedNovel.title}
                  </h2>

                  {currentPage ? (
                    <>
                      {currentPage.title && (
                        <h3 className="novel-modal-chapter" translate="no">
                          {currentPage.title}
                        </h3>
                      )}
                      <div className="novel-modal-text notranslate" translate="no">
                        {currentPage.content}
                      </div>
                    </>
                  ) : (
                    <p className="novel-modal-empty">No content yet.</p>
                  )}

                  <div className="novel-book-footer">
                    <span className="novel-modal-page-count">
                      {readerPages.length
                        ? `Page ${pageIndex + 1}/${readerPages.length}`
                        : "No pages"}
                    </span>
                  </div>
                </div>

                <div className="novel-modal-nav">
                  <button
                    type="button"
                    onClick={() => setPageIndex((index) => Math.max(0, index - 1))}
                    disabled={pageIndex === 0}
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={17} />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPageIndex((index) =>
                        Math.min(index + 1, readerPages.length - 1),
                      )
                    }
                    disabled={pageIndex >= readerPages.length - 1}
                    aria-label="Next page"
                  >
                    Next
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            )}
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

      <Footer tagline="Stories that stay in your heart." />
    </div>
  );
}

export default Novel;
