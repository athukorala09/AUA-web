import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, MessageCircle, Send } from "lucide-react";

import Footer from "../components/Footer";
import { useReaderAuth } from "../auth/ReaderAuthContext";
import { addNovelComment, getNovel, getNovelComments } from "../api/adminApi";

const formatTime = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

function NovelCommentPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { reader, ready } = useReaderAuth();

  const [novel, setNovel] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userName, setUserName] = useState("");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const [novelData, commentsData] = await Promise.all([
          getNovel(id),
          getNovelComments(id),
        ]);

        if (!cancelled) {
          setNovel(novelData);
          setComments(Array.isArray(commentsData) ? commentsData : []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load comments.");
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
  }, [id]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!ready) return;

    if (!reader) {
      navigate(
        `/reader/login?redirect=${encodeURIComponent(location.pathname)}`
      );
      return;
    }

    if (!userName.trim() || !text.trim()) {
      setFormError("Please enter your name and a comment.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      const created = await addNovelComment(id, {
        userName: userName.trim(),
        text: text.trim(),
      });

      setComments((current) => [...current, created]);
      setText("");
    } catch (err) {
      setFormError(err.message || "Unable to add comment.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="comment-dark-page min-h-screen bg-gradient-to-b from-sky-50 via-white to-slate-50 text-slate-900">
      <section className="relative overflow-hidden bg-gradient-to-br from-sky-100 via-blue-50 to-indigo-100 px-6 py-12 text-center sm:py-16">
        <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-white/50 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-blue-200/40 blur-3xl" />

        <div className="relative mx-auto max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/70 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.22em] text-blue-700 shadow-sm backdrop-blur">
            <BookOpen size={16} />
            AUA Stories
          </span>

          <h1 className="mt-6 font-serif text-3xl leading-tight text-slate-900 sm:text-4xl">
            Novel <span className="italic text-blue-600">Comments</span>
          </h1>

          {novel && (
            <p className="mt-3 text-sm text-slate-600">
              <span className="font-semibold text-blue-700" translate="no">{novel.title}</span>
              <span className="mx-2 text-slate-300">|</span>
              By <span translate="no">{novel.author}</span>
            </p>
          )}

          <Link
            to="/novels"
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-600 transition hover:gap-3 hover:text-blue-800"
          >
            <ArrowLeft size={17} />
            Back to Novels
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        {loading ? (
          <div className="rounded-2xl border border-blue-100 bg-white py-16 text-center text-slate-500 shadow-sm">
            Loading comments...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-100 bg-red-50 py-16 text-center text-red-600">
            {error}
          </div>
        ) : (
          <>
            <div className="mb-8 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                <MessageCircle size={19} />
              </span>
              <h2 className="text-xl font-bold text-slate-800 sm:text-2xl">
                Comments
              </h2>
            </div>

            {ready && !reader ? (
              <div className="mb-10 rounded-2xl border border-blue-100 bg-white p-6 text-center shadow-sm sm:p-7">
                <h3 className="font-serif text-xl text-slate-900">
                  Sign in to add a comment
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  You can read every comment without an account.
                </p>
                <Link
                  to={`/reader/login?redirect=${encodeURIComponent(
                    location.pathname
                  )}`}
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
                >
                  <Send size={16} />
                  Sign In
                </Link>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="mb-10 rounded-2xl border border-blue-100 bg-white p-6 shadow-sm sm:p-7"
              >
                <h3 className="font-serif text-xl text-slate-900">
                  Add a comment
                </h3>

                <div className="mt-5">
                  <label
                    htmlFor="novel-comment-name"
                    className="mb-2 block text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500"
                  >
                    Your name
                  </label>
                  <input
                    id="novel-comment-name"
                    type="text"
                    value={userName}
                    onChange={(event) => setUserName(event.target.value)}
                    maxLength={80}
                    placeholder="Enter your name"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  />
                </div>

                <div className="mt-4">
                  <label
                    htmlFor="novel-comment-text"
                    className="mb-2 block text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500"
                  >
                    Comment
                  </label>
                  <textarea
                    id="novel-comment-text"
                    rows={3}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    maxLength={1000}
                    placeholder="Write your comment..."
                    className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  />
                </div>

                {formError && (
                  <p className="mt-3 text-sm text-red-600">{formError}</p>
                )}

                <div className="mt-5 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Send size={16} />
                    {saving ? "Posting..." : "Post Comment"}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-4">
              {comments.length === 0 ? (
                <div className="rounded-2xl border border-blue-100 bg-white py-14 text-center text-slate-500 shadow-sm">
                  No comments yet. Be the first to comment.
                </div>
              ) : (
                comments.map((comment) => (
                  <article
                    key={comment._id}
                    className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6"
                    translate="no"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-bold text-white">
                        {String(comment.userName || "?").charAt(0).toUpperCase()}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="font-semibold text-slate-900">
                            {comment.userName}
                          </span>
                          <span className="text-xs text-slate-400">
                            {formatTime(comment.createdAt)}
                          </span>
                        </div>

                        <p className="mt-2 whitespace-pre-line text-[15px] leading-7 text-slate-600">
                          {comment.text}
                        </p>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          </>
        )}
      </section>

      <Footer tagline="Stories that stay in your heart." />
    </div>
  );
}

export default NovelCommentPage;
