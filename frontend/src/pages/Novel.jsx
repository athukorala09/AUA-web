import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  BookmarkCheck,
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

import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import Footer from "../components/Footer";
import OptimizedImage from "../components/OptimizedImage";
import { useReaderAuth } from "../auth/ReaderAuthContext";
import {
  addNovelComment,
  fetchNovelPdf,
  getBookmark,
  getBookmarks,
  getNovel,
  getNovelComments,
  getNovelCoverUrl,
  getNovelPreviews,
  getReactions,
  removeBookmark,
  saveBookmark,
  setReaction,
} from "../api/adminApi";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const NOVEL_CATEGORIES = [
  "Romantic",
  "Sadness",
  "Fantasy",
  "Horror",
  "mysterious",
  "crime",
  "Nature",
  "Adventure",
  "Dystopian"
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
      chapterIndex: 0,
      chapterTitle: "",
    }));
  }

  const pages = [];

  chapters.forEach((chapter, chapterIndex) => {
    const parts = splitChapterPages(chapter.content);

    parts.forEach((content, index) => {
      pages.push({
        title:
          parts.length > 1
            ? `${chapter.title} (${index + 1}/${parts.length})`
            : chapter.title,
        content,
        chapterIndex,
        chapterTitle: chapter.title,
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
  const [novelLoaded, setNovelLoaded] = useState(false);
  const [reading, setReading] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfPages, setPdfPages] = useState(0);
  const [pdfZoom, setPdfZoom] = useState(1);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const pdfCanvasRef = useRef(null);
  const pdfDocRef = useRef(null);
  const pdfRenderRef = useRef(null);
  const readerPageRef = useRef(null);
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
  const [bookmarks, setBookmarks] = useState({});
  const [bookmarksReaderId, setBookmarksReaderId] = useState(null);
  const [bookmarkSaving, setBookmarkSaving] = useState(false);
  const [bookmarkMessage, setBookmarkMessage] = useState("");
  const scrollTopRef = useRef(0);
  const pendingResumeRef = useRef(null);
  const pendingScrollRef = useRef(null);
  const { reader, ready } = useReaderAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const locationRef = useRef(location);
  const navigateRef = useRef(navigate);
  const openNovelRef = useRef(null);
  const isPdfNovel = Boolean(selectedNovel?.hasPdf);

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

  useEffect(() => {
    if (!reader) return;

    let cancelled = false;

    getBookmarks()
      .then((data) => {
        if (cancelled) return;

        const next = {};

        (Array.isArray(data.bookmarks) ? data.bookmarks : []).forEach(
          (bookmark) => {
            next[bookmark.novelId] = bookmark;
          }
        );

        setBookmarks(next);
        setBookmarksReaderId(String(reader._id));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [reader]);

  const openNovel = async (novel, resume = null) => {
    setSelectedNovel(novel);
    setNovelLoaded(false);
    setReading(Boolean(resume));
    setPageIndex(0);
    setPdfDoc(null);
    setPdfPage(1);
    setPdfPages(0);
    setPdfLoading(Boolean(novel.hasPdf));
    setPdfError("");
    scrollTopRef.current = 0;
    pendingResumeRef.current = resume
      ? {
          pageIndex: Number(resume.pageIndex) || 0,
          scrollTop: Number(resume.scrollTop) || 0,
        }
      : null;
    pendingScrollRef.current = null;
    setCommentName("");
    setCommentText("");
    setCommentError("");
    setBookmarkMessage("");

    if (reader) {
      getBookmark(novel._id)
        .then((data) => {
          if (data.bookmark) {
            setBookmarks((current) => ({
              ...current,
              [novel._id]: data.bookmark,
            }));
            setBookmarksReaderId(String(reader._id));
          }
        })
        .catch(() => {});
    }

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
      setNovelLoaded(true);
      setCommentsByNovel((current) => ({
        ...current,
        [novel._id]: Array.isArray(comments) ? comments : [],
      }));
    } catch {
      setNovelLoaded(true);
      setCommentsByNovel((current) => ({
        ...current,
        [novel._id]: current[novel._id] || [],
      }));
    }
  };

  const closeNovel = () => {
    setSelectedNovel(null);
    setNovelLoaded(false);
    setReading(false);
    setPdfDoc(null);
    setPdfPage(1);
    setPdfPages(0);
    setPdfError("");
    setBookmarkMessage("");
    scrollTopRef.current = 0;
    pendingResumeRef.current = null;
    pendingScrollRef.current = null;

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
    locationRef.current = location;
    navigateRef.current = navigate;
    openNovelRef.current = openNovel;
  });

  useEffect(() => {
    const resume = locationRef.current.state?.resumeBookmark;
    const match = /^#novel-(.+)$/.exec(window.location.hash);

    if (resume?.novelId) {
      const resumeData = resume;

      queueMicrotask(() => {
        openNovelRef.current(
          { _id: resumeData.novelId, ...(resumeData.novel || {}) },
          resumeData
        );
        navigateRef.current(locationRef.current.pathname, {
          replace: true,
          state: null,
        });
      });

      return;
    }

    if (!match) return;

    const timer = setTimeout(() => openNovelRef.current({ _id: match[1] }), 0);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const clearDocument = () => {
      Promise.resolve(pdfRenderRef.current?.cancel?.()).catch(() => {});
      pdfDocRef.current?.destroy?.();
      pdfDocRef.current = null;
    };

    if (!reading || !selectedNovel?._id || !selectedNovel.hasPdf) {
      clearDocument();
      return undefined;
    }

    const load = async () => {
      try {
        const data = await fetchNovelPdf(selectedNovel._id);

        if (cancelled) return;

        const document = await pdfjsLib.getDocument({
          data,
          isEvalSupported: false,
        }).promise;

        if (cancelled) {
          document.destroy();
          return;
        }

        pdfDocRef.current = document;
        setPdfDoc(document);
        setPdfPages(document.numPages);
        setPdfPage(1);
        setPdfZoom(1);
      } catch (err) {
        if (!cancelled) {
          setPdfError(err.message || "Unable to load PDF.");
        }
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
      clearDocument();
    };
  }, [reading, selectedNovel?._id, selectedNovel?.hasPdf]);

  useEffect(() => {
    if (!pdfDoc || !pdfPage || !reading) return undefined;

    let cancelled = false;

    const render = async () => {
      Promise.resolve(pdfRenderRef.current?.cancel?.()).catch(() => {});

      try {
        const page = await pdfDoc.getPage(pdfPage);
        const canvas = pdfCanvasRef.current;

        if (!canvas || cancelled) return;

        const viewport = page.getViewport({ scale: 1.3 * pdfZoom });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform = ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0];
        const task = page.render({ canvas, viewport, transform });
        pdfRenderRef.current = task;

        await task.promise;
      } catch (err) {
        if (!cancelled && err?.name !== "RenderingCancelledException") {
          setPdfError("Unable to render this PDF page.");
        }
      }
    };

    render();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pdfPage, pdfZoom, reading]);

  useEffect(() => {
    if (!reading || !isPdfNovel) return undefined;

    const blockShortcuts = (event) => {
      if (!event.ctrlKey && !event.metaKey) return;

      const key = String(event.key || "").toLowerCase();

      if (["c", "v", "a", "p", "s"].includes(key)) {
        event.preventDefault();
      }
    };

    document.addEventListener("keydown", blockShortcuts, true);

    return () => document.removeEventListener("keydown", blockShortcuts, true);
  }, [reading, isPdfNovel]);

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
  const readerBookmarks =
    reader && bookmarksReaderId === String(reader._id) ? bookmarks : {};
  const currentBookmark = selectedNovel
    ? readerBookmarks[selectedNovel._id] || null
    : null;

  useEffect(() => {
    if (
      !reading ||
      !novelLoaded ||
      !selectedNovel ||
      isPdfNovel ||
      !readerPages.length
    ) {
      return;
    }

    const pending = pendingResumeRef.current;

    if (!pending) return;

    pendingResumeRef.current = null;
    pendingScrollRef.current = pending.scrollTop;

    const index = Math.max(
      0,
      Math.min(pending.pageIndex, readerPages.length - 1)
    );

    setPageIndex(index);
  }, [reading, novelLoaded, selectedNovel, isPdfNovel, readerPages]);

  useEffect(() => {
    if (!reading || !isPdfNovel || !pdfDoc) return;

    const pending = pendingResumeRef.current;

    if (!pending) return;

    pendingResumeRef.current = null;
    pendingScrollRef.current = null;

    setPdfPage(
      Math.max(1, Math.min((Number(pending.pageIndex) || 0) + 1, pdfPages))
    );
  }, [reading, isPdfNovel, pdfDoc, pdfPages]);

  useEffect(() => {
    if (!reading || pendingScrollRef.current === null) return;

    const scrollTop = pendingScrollRef.current;
    pendingScrollRef.current = null;

    const frame = requestAnimationFrame(() => {
      if (readerPageRef.current) {
        readerPageRef.current.scrollTop = scrollTop;
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [reading, pageIndex, selectedNovel]);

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
    if (!ready) return;

    if (!reader) {
      navigate("/reader/login?redirect=%2Fnovels");
      return;
    }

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

  useEffect(() => {
    if (!bookmarkMessage) return;

    const timer = setTimeout(() => setBookmarkMessage(""), 3000);

    return () => clearTimeout(timer);
  }, [bookmarkMessage]);

  const handleSaveBookmark = async () => {
    if (!reader) {
      setBookmarkMessage("Sign in to save your place.");
      return;
    }

    if (!selectedNovel) return;

    setBookmarkSaving(true);

    try {
      const page = currentPage || {};
      const data = await saveBookmark(selectedNovel._id, {
        pageIndex: isPdfNovel ? pdfPage - 1 : pageIndex,
        scrollTop: isPdfNovel ? 0 : scrollTopRef.current,
        chapterIndex: Number.isInteger(page.chapterIndex)
          ? page.chapterIndex
          : 0,
        chapterTitle: page.chapterTitle || page.title || "",
      });

      setBookmarks((current) => ({
        ...current,
        [selectedNovel._id]: data.bookmark,
      }));
      setBookmarksReaderId(String(reader._id));
      setBookmarkMessage("Bookmark saved.");
    } catch (err) {
      setBookmarkMessage(err.message || "Unable to save bookmark.");
    } finally {
      setBookmarkSaving(false);
    }
  };

  const handleRemoveBookmark = async () => {
    if (!selectedNovel) return;

    setBookmarkSaving(true);

    try {
      await removeBookmark(selectedNovel._id);
      setBookmarks((current) => {
        const next = { ...current };
        delete next[selectedNovel._id];
        return next;
      });
      setBookmarkMessage("Bookmark removed.");
    } catch (err) {
      setBookmarkMessage(err.message || "Unable to remove bookmark.");
    } finally {
      setBookmarkSaving(false);
    }
  };

  const resumeBookmark = (bookmark) => {
    const novel = bookmark.novel || { _id: bookmark.novelId };

    if (novel._id) {
      setBookmarks((current) => ({ ...current, [novel._id]: bookmark }));
      if (reader) setBookmarksReaderId(String(reader._id));
      openNovel(novel, bookmark);
    }
  };

  const startReading = () => {
    setReading(true);
    setPageIndex(0);
    setPdfPage(1);

    if (isPdfNovel) {
      setPdfLoading(true);
      setPdfError("");
    }

    scrollTopRef.current = 0;
  };

  const scrollReaderToTop = () => {
    readerPageRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goToPreviousPage = () => {
    scrollTopRef.current = 0;
    setPageIndex((index) => Math.max(0, index - 1));
    scrollReaderToTop();
  };

  const goToNextPage = () => {
    scrollTopRef.current = 0;
    setPageIndex((index) => Math.min(index + 1, readerPages.length - 1));
    scrollReaderToTop();
  };

  const goToPreviousPdfPage = () => setPdfPage((page) => Math.max(1, page - 1));
  const goToNextPdfPage = () =>
    setPdfPage((page) => Math.min(page + 1, pdfPages || page));
  const zoomOutPdf = () => setPdfZoom((zoom) => Math.max(0.6, zoom - 0.2));
  const zoomInPdf = () => setPdfZoom((zoom) => Math.min(2.2, zoom + 0.2));

  const handleCommentSubmit = async (event) => {
    event.preventDefault();

    if (!selectedNovel) return;

    if (!ready) return;

    if (!reader) {
      navigate("/reader/login?redirect=%2Fnovels");
      return;
    }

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

        <div className="mx-auto mt-6 max-w-4xl space-y-3 text-left">
          <div className="flex flex-nowrap items-center gap-1.5">
            <span className="reader-category-label mr-1 shrink-0 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
              Category
            </span>
            {["", ...NOVEL_CATEGORIES].map((category) => (
              <button
                key={category || "all"}
                type="button"
                onClick={() => setSelectedCategory(category)}
                aria-pressed={selectedCategory === category}
                className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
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
                          <OptimizedImage
                            className="absolute inset-0"
                            imageClassName="novel-cover-img"
                            src={`${getNovelCoverUrl(novel._id)}?v=${novel.updatedAt || novel.createdAt || ""}`}
                            alt={`${novel.title} cover`}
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
                      {readerBookmarks[novel._id] ? (
                        <button
                          type="button"
                          className="novel-read-btn novel-continue-btn"
                          onClick={() =>
                            resumeBookmark(readerBookmarks[novel._id])
                          }
                        >
                          Continue Reading
                          <ArrowRight size={15} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="novel-read-btn"
                          onClick={() => openNovel(novel)}
                        >
                          View Details
                        </button>
                      )}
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
                  <OptimizedImage
                    className="novel-modal-image-wrap"
                    imageClassName="novel-modal-image"
                    src={`${getNovelCoverUrl(selectedNovel._id)}?v=${selectedNovel.updatedAt || ""}`}
                    alt={`${selectedNovel.title} cover`}
                    eager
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
                  {currentBookmark && (
                    <button
                      type="button"
                      className="novel-read-btn novel-continue-btn"
                      onClick={() => resumeBookmark(currentBookmark)}
                    >
                      Continue Reading
                      <BookmarkCheck size={15} />
                    </button>
                  )}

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

                  {ready && !reader ? (
                    <p className="novel-modal-empty">
                      <Link to="/reader/login?redirect=%2Fnovels">
                        Sign in to add a comment.
                      </Link>
                    </p>
                  ) : (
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
                  )}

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
              <div className={isPdfNovel ? "novel-book novel-pdf-book" : "novel-book"}>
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

                  <div className="novel-bookmark-controls">
                    {reader ? (
                      <>
                        <button
                          type="button"
                          className={
                            currentBookmark
                              ? "novel-bookmark-btn active"
                              : "novel-bookmark-btn"
                          }
                          onClick={handleSaveBookmark}
                          disabled={bookmarkSaving}
                          title="Save current reading position"
                        >
                          {currentBookmark ? (
                            <BookmarkCheck size={15} />
                          ) : (
                            <Bookmark size={15} />
                          )}
                          {bookmarkSaving
                            ? "Saving..."
                            : currentBookmark
                              ? "Update Bookmark"
                              : "Bookmark"}
                        </button>

                        {currentBookmark && (
                          <button
                            type="button"
                            className="novel-bookmark-remove"
                            onClick={handleRemoveBookmark}
                            disabled={bookmarkSaving}
                            title="Remove bookmark"
                          >
                            <X size={14} />
                            Remove
                          </button>
                        )}
                      </>
                    ) : (
                      <Link
                        to="/reader/login?redirect=%2Fnovels"
                        className="novel-bookmark-btn"
                        title="Sign in to save your place"
                      >
                        <Bookmark size={15} />
                        Sign in to bookmark
                      </Link>
                    )}
                  </div>
                </div>

                {bookmarkMessage && (
                  <p className="novel-bookmark-status" role="status">
                    {bookmarkMessage}
                  </p>
                )}

                {isPdfNovel ? (
                  <div
                    className="novel-pdf-reader"
                    onContextMenu={(event) => event.preventDefault()}
                    onDragStart={(event) => event.preventDefault()}
                  >
                    <div className="novel-book-page novel-pdf-stage">
                      <span className="novel-category" translate="no">{selectedNovel.category}</span>
                      <h2 id="novel-modal-title" className="novel-book-title" translate="no">
                        {selectedNovel.title}
                      </h2>

                      {pdfLoading ? (
                        <p className="novel-modal-empty">Opening PDF...</p>
                      ) : pdfError ? (
                        <p className="novel-pdf-error">{pdfError}</p>
                      ) : (
                        <canvas className="novel-pdf-canvas" ref={pdfCanvasRef} />
                      )}
                    </div>

                    <div className="novel-pdf-controls">
                      <button
                        type="button"
                        onClick={goToPreviousPdfPage}
                        disabled={pdfPage <= 1 || pdfLoading}
                        aria-label="Previous PDF page"
                      >
                        <ChevronLeft size={17} />
                        Previous
                      </button>

                      <span className="novel-modal-page-count novel-pdf-pages">
                        Page {pdfPage} / {pdfPages || "--"}
                      </span>

                      <button
                        type="button"
                        onClick={goToNextPdfPage}
                        disabled={pdfPage >= pdfPages || pdfLoading}
                        aria-label="Next PDF page"
                      >
                        Next
                        <ChevronRight size={17} />
                      </button>

                      <div className="novel-pdf-zoom">
                        <button
                          type="button"
                          onClick={zoomOutPdf}
                          disabled={pdfZoom <= 0.6}
                          aria-label="Zoom out"
                        >
                          &minus;
                        </button>
                        <span>{Math.round(pdfZoom * 100)}%</span>
                        <button
                          type="button"
                          onClick={zoomInPdf}
                          disabled={pdfZoom >= 2.2}
                          aria-label="Zoom in"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className="novel-book-page"
                      ref={readerPageRef}
                      onScroll={(event) => {
                        scrollTopRef.current = event.currentTarget.scrollTop;
                      }}
                    >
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
                        onClick={goToPreviousPage}
                        disabled={pageIndex === 0}
                        aria-label="Previous page"
                      >
                        <ChevronLeft size={17} />
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={goToNextPage}
                        disabled={pageIndex >= readerPages.length - 1}
                        aria-label="Next page"
                      >
                        Next
                        <ChevronRight size={17} />
                      </button>
                    </div>
                  </>
                )}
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
