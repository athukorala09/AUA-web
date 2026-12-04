import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, Trash2 } from "lucide-react";

import { useReaderAuth } from "../auth/ReaderAuthContext";
import Footer from "../components/Footer";
import { getBookmarks, removeBookmark } from "../api/adminApi";

const formatBookmarkDate = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

function Bookmarks() {
  const { reader, ready } = useReaderAuth();
  const navigate = useNavigate();
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState("");

  useEffect(() => {
    if (!ready || !reader) return;

    let cancelled = false;

    queueMicrotask(() => {
      setLoading(true);
      setError("");

      getBookmarks()
        .then((data) => {
          if (!cancelled) {
            setBookmarks(Array.isArray(data.bookmarks) ? data.bookmarks : []);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err.message || "Unable to load bookmarks.");
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    });

    return () => {
      cancelled = true;
    };
  }, [reader, ready]);

  const handleContinue = (bookmark) => {
    navigate("/novels", { state: { resumeBookmark: bookmark } });
  };

  const handleRemove = async (bookmark) => {
    setRemoving(bookmark.id);
    setError("");

    try {
      await removeBookmark(bookmark.novelId);
      setBookmarks((current) =>
        current.filter((item) => item.id !== bookmark.id)
      );
    } catch (err) {
      setError(err.message || "Unable to remove bookmark.");
    } finally {
      setRemoving("");
    }
  };

  return (
    <div className="bookmarks-page">
      <div className="bookmarks-header">
        <div>
          <span className="novel-label">
            <BookOpen size={16} />
            YOUR READING LIST
          </span>
          <h1 className="bookmarks-title">My Bookmarks</h1>
          <p className="bookmarks-subtitle">
            Pick up every story right where you left off.
          </p>
        </div>

        <Link to="/novels" className="back-home">
          <ArrowRight size={17} />
          Browse Novels
        </Link>
      </div>

      {!ready ? (
        <p className="collection-message">Checking your account...</p>
      ) : !reader ? (
        <div className="bookmarks-empty">
          <BookOpen size={32} />
          <h2>Sign in to see your bookmarks</h2>
          <p>Your saved reading positions stay with your account.</p>
          <Link
            to="/reader/login?redirect=%2Fbookmarks"
            className="bookmark-continue"
          >
            Sign In
            <ArrowRight size={15} />
          </Link>
        </div>
      ) : loading ? (
        <p className="collection-message">Loading bookmarks...</p>
      ) : (
        <>
          {error && <p className="admin-error bookmarks-error">{error}</p>}

          {bookmarks.length === 0 ? (
            <div className="bookmarks-empty">
              <BookOpen size={32} />
              <h2>No bookmarks yet</h2>
              <p>
                Open a novel, tap Bookmark while reading, and it will appear
                here.
              </p>
              <Link to="/novels" className="bookmark-continue">
                Explore Novels
                <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <div className="bookmark-table-wrap">
              <table className="bookmark-table">
                <thead>
                  <tr>
                    <th>User Name</th>
                    <th>Email</th>
                    <th>Book Title</th>
                    <th>Author</th>
                    <th>Last Read Page / Chapter</th>
                    <th>Date</th>
                    <th>Continue Reading</th>
                    <th>Remove</th>
                  </tr>
                </thead>

                <tbody>
                  {bookmarks.map((bookmark) => {
                    const novel = bookmark.novel;
                    const pageLabel = `Page ${bookmark.pageIndex + 1}`;
                    const chapterLabel = bookmark.chapterTitle || pageLabel;
                    const date = formatBookmarkDate(bookmark.updatedAt);

                    return (
                      <tr key={bookmark.id}>
                        <td data-label="User Name" translate="no">
                          {reader.name}
                        </td>
                        <td data-label="Email" translate="no">
                          {reader.email}
                        </td>
                        <td data-label="Book Title" className="bookmark-title-cell" translate="no">
                          {novel?.title || "Novel unavailable"}
                        </td>
                        <td data-label="Author" className="bookmark-author-cell" translate="no">
                          {novel?.author || "—"}
                        </td>
                        <td data-label="Last Read Page / Chapter" className="bookmark-progress-cell">
                          <span className="bookmark-progress-main" translate="no">
                            {chapterLabel}
                          </span>
                          {bookmark.chapterTitle && (
                            <span className="bookmark-progress-sub">
                              {pageLabel}
                            </span>
                          )}
                        </td>
                        <td data-label="Date" className="bookmark-date-cell">
                          {date || "—"}
                        </td>
                        <td data-label="Continue Reading">
                          <div className="bookmark-row-actions">
                            <button
                              type="button"
                              className="bookmark-continue"
                              onClick={() => handleContinue(bookmark)}
                              disabled={!novel}
                            >
                              <ArrowRight size={14} />
                              Continue Reading
                            </button>
                          </div>
                        </td>
                        <td data-label="Remove">
                          <div className="bookmark-row-actions">
                            <button
                              type="button"
                              className="bookmark-remove"
                              onClick={() => handleRemove(bookmark)}
                              disabled={removing === bookmark.id}
                            >
                              <Trash2 size={14} />
                              {removing === bookmark.id ? "Removing..." : "Remove"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <Footer tagline="Stories that stay in your heart." />
    </div>
  );
}

export default Bookmarks;
