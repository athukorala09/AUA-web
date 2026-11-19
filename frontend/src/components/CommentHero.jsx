import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BookOpen, Feather } from "lucide-react";

function CommentHero({ title, author, imageUrl, kind = "poem" }) {
  const [failedImage, setFailedImage] = useState("");
  const hasImage = Boolean(imageUrl) && imageUrl !== failedImage;
  const isNovel = kind === "novel";

  return (
    <section
      aria-labelledby="comment-page-title"
      className="relative isolate flex min-h-80 items-center overflow-hidden bg-gradient-to-br from-sky-100 via-blue-50 to-indigo-100 px-6 py-14 text-center sm:min-h-96 sm:py-20"
    >
      {hasImage ? (
        <>
          <img
            key={imageUrl}
            src={imageUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_35%]"
            onError={() => setFailedImage(imageUrl)}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/70 to-slate-950/60" />
        </>
      ) : (
        <>
          <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-white/50 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-blue-200/40 blur-3xl" />
        </>
      )}

      <div className="relative mx-auto w-full max-w-3xl">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[11px] font-bold uppercase tracking-[0.22em] shadow-sm backdrop-blur ${
            hasImage
              ? "border-white/25 bg-white/10 text-white"
              : "border-blue-200 bg-white/70 text-blue-700"
          }`}
        >
          {isNovel ? <BookOpen size={16} /> : <Feather size={16} />}
          {isNovel ? "AUA Stories" : "AUA Poetry"}
        </span>

        <p
          className={`mt-6 text-xs font-semibold uppercase tracking-[0.2em] ${
            hasImage ? "text-sky-100" : "text-blue-600"
          }`}
        >
          {isNovel ? "Novel comments" : "Poem comments"}
        </p>

        <h1
          id="comment-page-title"
          className={`mt-3 break-words font-serif text-3xl leading-tight sm:text-4xl lg:text-5xl ${
            hasImage ? "text-white drop-shadow-sm" : "text-slate-900"
          }`}
        >
          {title || (isNovel ? "Novel Comments" : "Poem Comments")}
        </h1>

        {author && (
          <p className={`mt-4 text-sm sm:text-base ${hasImage ? "text-white/90" : "text-slate-600"}`}>
            By {author}
          </p>
        )}

        <Link
          to={isNovel ? "/novels" : "/poems"}
          className={`mt-7 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition hover:gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 ${
            hasImage
              ? "text-white hover:bg-white/10 focus-visible:outline-white"
              : "text-blue-600 hover:bg-white/60 hover:text-blue-800 focus-visible:outline-blue-600"
          }`}
        >
          <ArrowLeft size={17} />
          {isNovel ? "Back to Novels" : "Back to Poems"}
        </Link>
      </div>
    </section>
  );
}

export default CommentHero;
