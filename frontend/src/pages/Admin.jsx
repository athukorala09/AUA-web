
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import withTranslate from "../i18n/withTranslate";
import {
  Bell,
  Camera,
  Eye,
  Feather,
  Lock,
  LogOut,
  Mail,
  Plus,
  Pencil,
  Trash2,
  X,
  Save,
  BookOpen,
  PenLine,
  Search,
  Quote as QuoteIcon,
  Upload,
} from "lucide-react";

import {
  getPoems,
  getPoem,
  getPoemImageUrl,
  addPoem,
  updatePoem,
  deletePoem,
  getAdminNovels,
  getNovel,
  getNovelCoverUrl,
  addNovel,
  updateNovel,
  deleteNovel,
  getQuotes,
  addQuote,
  updateQuote,
  deleteQuote,
  updateAdminProfile,
  getImageUrl,
  isStoredImageId,
  getFeedback,
  markFeedbackRead,
  deleteFeedback,
  validatePdfFile,
  uploadNovelPdf,
} from "../api/adminApi";
import {
  IMAGE_TYPES,
  MAX_IMAGE_SIZE,
  compressImageFile,
} from "../utils/imageUpload";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const NOVELS_PER_PAGE = 10;
const DEFAULT_QUOTE_IMAGE =
  "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='48'%20height='64'%20viewBox='0%200%2048%2064'%3E%3Crect%20width='48'%20height='64'%20fill='%23eff6ff'/%3E%3Ctext%20x='24'%20y='42'%20text-anchor='middle'%20font-family='Georgia,serif'%20font-size='30'%20fill='%2393c5fd'%3E%E2%80%9C%3C/text%3E%3C/svg%3E";
const DEFAULT_POEM_IMAGE =
  "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='48'%20height='64'%20viewBox='0%200%2048%2064'%3E%3Crect%20width='48'%20height='64'%20fill='%23eff6ff'/%3E%3Ctext%20x='24'%20y='42'%20text-anchor='middle'%20font-family='Georgia,serif'%20font-size='30'%20fill='%2393c5fd'%3E%E2%9C%8E%3C/text%3E%3C/svg%3E";

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const formatFeedbackDate = (value) => {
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

const imageUrlInputValue = (value) =>
  isStoredImageId(value) || value.startsWith("data:") ? "" : value;

const emptyPoem = {
  title: "",
  author: "",
  category: "",
  content: "",
  imageUrl: "",
};

const emptyNovel = {
  title: "",
  author: "",
  category: "",
  description: "",
  synopsis: "",
  coverImage: "",
  chapters: [],
};

const emptyQuote = {
  text: "",
  author: "",
  category: "",
  imageUrl: "",
};

function ImageUploadField({ label, name, value, onChange }) {
  const [error, setError] = useState("");

  const handleFileChange = async (event) => {
    const input = event.target;
    const file = input.files?.[0];

    input.value = "";

    if (!file) return;

    if (!IMAGE_TYPES.includes(file.type)) {
      setError("Please choose a PNG, JPG, GIF, WEBP, or AVIF image.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError("Image must be smaller than 5MB.");
      return;
    }

    setError("");

    try {
      const imageData = await compressImageFile(file);

      onChange(name, imageData);
    } catch {
      setError("Unable to read image.");
    }
  };

  return (
    <label className="admin-field">
      <span>{label}</span>
      <div className="admin-image-row">
        {value && (
          <img className="admin-image-preview" src={getImageUrl(value)} alt="Image preview" />
        )}
        <div className="admin-input">
          <Camera size={16} />
          <input
            type="file"
            accept={IMAGE_TYPES.join(",")}
            onChange={handleFileChange}
          />
        </div>
        {value && (
          <button
            type="button"
            className="admin-icon-btn"
            aria-label="Remove image"
            title="Remove image"
            onClick={(event) => {
              event.preventDefault();
              setError("");
              onChange(name, "");
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>
      {error && <p className="admin-error">{error}</p>}
    </label>
  );
}

const formatPdfSize = (bytes) => {
  const size = Number(bytes) || 0;

  if (size >= 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${Math.max(1, Math.round(size / 1024))} KB`;
};

function PdfUploadField({
  label,
  file,
  existingPdf,
  progress,
  error,
  onSelect,
  onRemove,
}) {
  const inputRef = useRef(null);

  return (
    <div className="admin-field">
      <span>{label}</span>
      <button
        type="button"
        className="admin-pdf-choose"
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={16} />
        {file ? "Change PDF" : "Upload PDF"}
      </button>

      <input
        ref={inputRef}
        className="admin-pdf-input"
        type="file"
        accept="application/pdf,.pdf"
        onChange={onSelect}
      />

      {(file || existingPdf) && (
        <div className="admin-pdf-status">
          <div className="admin-pdf-info">
            <strong>{file?.name || existingPdf?.name}</strong>
            <span>{formatPdfSize(file?.size ?? existingPdf?.size)}</span>
            {file && (
              <button
                type="button"
                className="admin-icon-btn admin-icon-btn-danger"
                onClick={onRemove}
                title="Remove PDF"
                aria-label="Remove PDF"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {file && typeof progress === "number" && (
            <div className="admin-pdf-progress">
              <div className="admin-pdf-track">
                <i style={{ width: `${progress}%` }} />
              </div>
              <span>{progress}%</span>
            </div>
          )}
        </div>
      )}

      {error && <p className="admin-error">{error}</p>}
    </div>
  );
}

function EditModal({ title, item, fields, imageField, saving, error, onClose, onSave }) {
  const [form, setForm] = useState(() => ({ ...item }));

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const data = Object.fromEntries(
      Object.entries(form).filter(
        ([key]) => !["_id", "createdAt", "updatedAt", "__v"].includes(key)
      )
    );

    onSave(data);
  };

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-edit-title"
        className="admin-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="admin-modal-header">
          <h2 id="admin-edit-title">Edit {title}</h2>
          <button
            type="button"
            className="admin-icon-btn"
            onClick={onClose}
            aria-label="Close popup"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {error && <p className="admin-error">{error}</p>}

          {fields.map((field) => (
            <label className="admin-field" key={field.name}>
              <span>{field.label}</span>
              <div
                className={
                  field.multiline
                    ? "admin-input admin-input-textarea"
                    : "admin-input"
                }
              >
                {field.multiline ? (
                  <textarea
                    name={field.name}
                    value={form[field.name] ?? ""}
                    onChange={handleChange}
                    rows={field.rows || 5}
                    required={field.required}
                  />
                ) : (
                  <input
                    name={field.name}
                    value={form[field.name] ?? ""}
                    onChange={handleChange}
                    required={field.required}
                  />
                )}
              </div>
            </label>
          ))}

          {imageField && (
            <LocalizedImageUploadField
              label={imageField.label}
              name={imageField.name}
              value={form[imageField.name] || ""}
              onChange={handleImageChange}
            />
          )}

          <div className="admin-form-actions">
            <button type="submit" className="admin-save-btn" disabled={saving}>
              <Save size={16} />
              {saving ? "Saving..." : "Save Changes"}
            </button>
            <button type="button" className="admin-cancel-btn" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const poemEditFields = [
  { name: "title", label: "Title", required: true },
  { name: "author", label: "Author", required: true },
  { name: "category", label: "Category", required: true },
  { name: "content", label: "Content", multiline: true, rows: 8, required: true },
];

const novelEditFields = [
  { name: "title", label: "Title", required: true },
  { name: "author", label: "Author", required: true },
  { name: "category", label: "Category", required: true },
  {
    name: "synopsis",
    label: "Synopsis / Intro",
    multiline: true,
    rows: 4,
  },
  { name: "description", label: "Description", multiline: true, rows: 6 },
];

const poemImageField = { name: "imageUrl", label: "Picture (optional)" };
const novelImageField = {
  name: "coverImage",
  label: "Cover photo (optional)",
};

const quoteEditFields = [
  { name: "text", label: "Quote Text", multiline: true, rows: 6, required: true },
  { name: "author", label: "Author Name" },
  { name: "category", label: "Category", required: true },
];

const quoteImageField = { name: "imageUrl", label: "Background Image (optional)" };

function PoemManager() {
  const [poems, setPoems] = useState([]);
  const [form, setForm] = useState(emptyPoem);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [editingPoem, setEditingPoem] = useState(null);
  const [editingSaving, setEditingSaving] = useState(false);
  const [editingError, setEditingError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);

      try {
        const data = await getPoems({ omitImage: true });

        if (!cancelled) {
          setPoems(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, "Unable to load poems."));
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

  const filteredPoems = useMemo(() => {
    const term = query.trim().toLowerCase();

    if (!term) return poems;

    return poems.filter((poem) =>
      [poem.title, poem.author].some((value) =>
        String(value || "").toLowerCase().includes(term),
      ),
    );
  }, [poems, query]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setForm(emptyPoem);
    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (editingId) {
        const updated = await updatePoem(editingId, form);
        setPoems((prev) =>
          prev.map((poem) => (poem._id === editingId ? { ...poem, ...updated } : poem))
        );
        setNotice("Poem updated successfully.");
      } else {
        const created = await addPoem(form);
        setPoems((prev) => [created, ...prev]);
        setNotice("Poem created successfully.");
      }

      resetForm();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save poem."));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (poem) => {
    try {
      const fullPoem = await getPoem(poem._id);
      setEditingId(fullPoem._id);
      setForm({
        title: fullPoem.title || "",
        author: fullPoem.author || "",
        category: fullPoem.category || "",
        content: fullPoem.content || "",
        imageUrl: fullPoem.imageUrl || "",
      });
      setError("");
      setNotice("");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load poem."));
    }
  };

  const handleDelete = async (poem) => {
    if (!window.confirm(`Delete poem "${poem.title}"?`)) {
      return;
    }

    setError("");
    setNotice("");

    try {
      await deletePoem(poem._id);
      setPoems((prev) => prev.filter((item) => item._id !== poem._id));

      if (editingId === poem._id) {
        resetForm();
      }

      setNotice("Poem deleted successfully.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete poem."));
    }
  };

  const openPoem = async (poem) => {
    try {
      const fullPoem = await getPoem(poem._id);
      setEditingPoem(fullPoem);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load poem."));
    }
  };

  const closePopup = () => {
    setEditingPoem(null);
    setEditingError("");
  };

  const handlePopupSave = async (data) => {
    setEditingSaving(true);
    setEditingError("");

    try {
      const updated = await updatePoem(editingPoem._id, data);
      setPoems((prev) =>
        prev.map((poem) => (poem._id === updated._id ? { ...poem, ...updated } : poem))
      );
      setNotice("Poem updated successfully.");
      closePopup();
    } catch (err) {
      setEditingError(getErrorMessage(err, "Unable to update poem."));
    } finally {
      setEditingSaving(false);
    }
  };

  return (
    <div className="admin-manager">
      <form className="admin-form" onSubmit={handleSubmit}>
        <h2>{editingId ? "Edit Poem" : "Add New Poem"}</h2>

        {error && <p className="admin-error">{error}</p>}
        {notice && <p className="admin-notice">{notice}</p>}

        <label className="admin-field">
          <span>Title</span>
          <div className="admin-input">
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="Poem title"
              required
            />
          </div>
        </label>

        <div className="admin-form-row">
          <label className="admin-field">
            <span>Author</span>
            <div className="admin-input">
              <input
                name="author"
                value={form.author}
                onChange={handleChange}
                placeholder="Author name"
                required
              />
            </div>
          </label>

          <label className="admin-field">
            <span>Category</span>
            <div className="admin-input">
              <input
                name="category"
                value={form.category}
                onChange={handleChange}
                placeholder="e.g. Love"
                required
              />
            </div>
          </label>
        </div>

        <label className="admin-field">
          <span>Content</span>
          <div className="admin-input admin-input-textarea">
            <textarea
              name="content"
              value={form.content}
              onChange={handleChange}
              placeholder="Write the poem here..."
              rows={6}
              required
            />
          </div>
        </label>

        <label className="admin-field">
          <span>Image URL (optional)</span>
          <div className="admin-input">
            <input
              name="imageUrl"
              value={imageUrlInputValue(form.imageUrl)}
              onChange={handleChange}
              placeholder="https://..."
            />
          </div>
        </label>

        <LocalizedImageUploadField
          label="Upload photo (optional)"
          name="imageUrl"
          value={form.imageUrl}
          onChange={handleImageChange}
        />

        <div className="admin-form-actions">
          <button type="submit" className="admin-save-btn" disabled={saving}>
            <Save size={16} />
            {saving ? "Saving..." : editingId ? "Update Poem" : "Add Poem"}
          </button>

          {editingId && (
            <button
              type="button"
              className="admin-cancel-btn"
              onClick={resetForm}
            >
              <X size={16} />
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="admin-list">
        <div className="admin-list-header">
          <h2>Poems</h2>
          <span className="admin-count">{poems.length} total</span>
        </div>

        <div className="admin-input admin-search-input">
          <Search size={17} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title or author..."
            aria-label="Search poems"
          />
        </div>

        {loading ? (
          <p className="admin-status">Loading poems...</p>
        ) : filteredPoems.length === 0 ? (
          <p className="admin-status">
            {query ? "No poems match your search." : "No poems yet."}
          </p>
        ) : (
          <ul className="admin-items">
            {filteredPoems.map((poem) => (
              <li className="admin-item" key={poem._id}>
                <button
                  type="button"
                  className="admin-item-info admin-item-open"
                  onClick={() => openPoem(poem)}
                  title="Open poem"
                >
                  <div className="admin-novel-info">
                    <div className="admin-novel-text">
                      <h3 translate="no">{poem.title}</h3>
                      <p className="admin-item-author" translate="no">{poem.author}</p>
                      <div className="admin-category-row" aria-label="Categories">
                        {String(poem.category || "")
                          .split(",")
                          .map((c) => c.trim())
                          .filter(Boolean)
                          .map((c) => (
                            <span key={c} className="admin-category-pill" translate="no">
                              {c}
                            </span>
                          ))}
                      </div>
                      <p className="admin-item-preview" translate="no">{poem.content}</p>
                    </div>

                    <img
                      className="admin-novel-cover"
                      src={`${getPoemImageUrl(poem._id)}?v=${poem.updatedAt || poem._id}`}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = DEFAULT_POEM_IMAGE;
                      }}
                    />
                  </div>
                </button>

                <div className="admin-item-actions">
                  <button
                    type="button"
                    className="admin-icon-btn"
                    onClick={() => handleEdit(poem)}
                    title="Edit poem"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn admin-icon-btn-danger"
                    onClick={() => handleDelete(poem)}
                    title="Delete poem"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editingPoem && (
        <LocalizedEditModal
          title="Poem"
          item={editingPoem}
          fields={poemEditFields}
          imageField={poemImageField}
          saving={editingSaving}
          error={editingError}
          onClose={closePopup}
          onSave={handlePopupSave}
        />
      )}
    </div>
  );
}

function QuoteManager() {
  const [quotes, setQuotes] = useState([]);
  const [form, setForm] = useState(emptyQuote);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [editingQuote, setEditingQuote] = useState(null);
  const [editingSaving, setEditingSaving] = useState(false);
  const [editingError, setEditingError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);

      try {
        const data = await getQuotes();

        if (!cancelled) {
          setQuotes(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, "Unable to load quotes."));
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

  const filteredQuotes = useMemo(() => {
    const term = query.trim().toLowerCase();

    if (!term) return quotes;

    return quotes.filter((quote) =>
      [quote.text, quote.author, quote.category].some((value) =>
        String(value || "").toLowerCase().includes(term),
      ),
    );
  }, [quotes, query]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setForm(emptyQuote);
    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (editingId) {
        const updated = await updateQuote(editingId, form);
        setQuotes((prev) =>
          prev.map((quote) => (quote._id === editingId ? updated : quote))
        );
        setNotice("Quote updated successfully.");
      } else {
        const created = await addQuote(form);
        setQuotes((prev) => [created, ...prev]);
        setNotice("Quote created successfully.");
      }

      resetForm();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save quote."));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (quote) => {
    setEditingId(quote._id);
    setForm({
      text: quote.text || "",
      author: quote.author || "",
      category: quote.category || "",
      imageUrl: quote.imageUrl || "",
    });
    setError("");
    setNotice("");
  };

  const handleDelete = async (quote) => {
    if (!window.confirm(`Delete quote by "${quote.author}"?`)) {
      return;
    }

    setError("");
    setNotice("");

    try {
      await deleteQuote(quote._id);
      setQuotes((prev) => prev.filter((item) => item._id !== quote._id));

      if (editingId === quote._id) {
        resetForm();
      }

      setNotice("Quote deleted successfully.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete quote."));
    }
  };

  const closePopup = () => {
    setEditingQuote(null);
    setEditingError("");
  };

  const handlePopupSave = async (data) => {
    setEditingSaving(true);
    setEditingError("");

    try {
      const updated = await updateQuote(editingQuote._id, data);
      setQuotes((prev) =>
        prev.map((quote) => (quote._id === updated._id ? updated : quote))
      );
      setNotice("Quote updated successfully.");
      closePopup();
    } catch (err) {
      setEditingError(getErrorMessage(err, "Unable to update quote."));
    } finally {
      setEditingSaving(false);
    }
  };

  return (
    <div className="admin-manager">
      <form className="admin-form" onSubmit={handleSubmit}>
        <h2>{editingId ? "Edit Quote" : "Add New Quote"}</h2>

        {error && <p className="admin-error">{error}</p>}
        {notice && <p className="admin-notice">{notice}</p>}

        <label className="admin-field">
          <span>Quote Text</span>
          <div className="admin-input admin-input-textarea">
            <textarea
              name="text"
              value={form.text}
              onChange={handleChange}
              placeholder="Write the quote here..."
              rows={5}
              required
            />
          </div>
        </label>

        {editingId ? (
          <div className="admin-form-row">
            <label className="admin-field">
              <span>Author Name</span>
              <div className="admin-input">
                <input
                  name="author"
                  value={form.author}
                  onChange={handleChange}
                  placeholder="Author name"
                />
              </div>
            </label>

            <label className="admin-field">
              <span>Category</span>
              <div className="admin-input">
                <input
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  placeholder="e.g. Life"
                  required
                />
              </div>
            </label>
          </div>
        ) : (
          <label className="admin-field">
            <span>Category</span>
            <div className="admin-input">
              <input
                name="category"
                value={form.category}
                onChange={handleChange}
                placeholder="e.g. Life"
                required
              />
            </div>
          </label>
        )}

        <label className="admin-field">
          <span>Image URL (optional)</span>
          <div className="admin-input">
            <input
              name="imageUrl"
              value={imageUrlInputValue(form.imageUrl)}
              onChange={handleChange}
              placeholder="https://..."
            />
          </div>
        </label>

        <LocalizedImageUploadField
          label="Upload background image (optional)"
          name="imageUrl"
          value={form.imageUrl}
          onChange={handleImageChange}
        />

        <div className="admin-form-actions">
          <button type="submit" className="admin-save-btn" disabled={saving}>
            <Save size={16} />
            {saving ? "Saving..." : editingId ? "Update Quote" : "Add Quote"}
          </button>

          {editingId && (
            <button
              type="button"
              className="admin-cancel-btn"
              onClick={resetForm}
            >
              <X size={16} />
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="admin-list">
        <div className="admin-list-header">
          <h2>Quotes</h2>
          <span className="admin-count">{quotes.length} total</span>
        </div>

        <div className="admin-input admin-search-input">
          <Search size={17} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by text, author or category..."
            aria-label="Search quotes"
          />
        </div>

        {loading ? (
          <p className="admin-status">Loading quotes...</p>
        ) : filteredQuotes.length === 0 ? (
          <p className="admin-status">
            {query ? "No quotes match your search." : "No quotes yet."}
          </p>
        ) : (
          <ul className="admin-items">
            {filteredQuotes.map((quote) => (
              <li className="admin-item" key={quote._id}>
                <button
                  type="button"
                  className="admin-item-info admin-item-open"
                  onClick={() => setEditingQuote(quote)}
                  title="Open quote"
                >
                  <div className="admin-novel-info">
                    <div className="admin-novel-text">
                      <h3 translate="no">{quote.author}</h3>
                      <p translate="no">{quote.category}</p>
                      <p className="admin-item-preview" translate="no">{quote.text}</p>
                    </div>

                    <img
                      className="admin-novel-cover"
                      src={getImageUrl(quote.imageUrl) || DEFAULT_QUOTE_IMAGE}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                </button>

                <div className="admin-item-actions">
                  <button
                    type="button"
                    className="admin-icon-btn"
                    onClick={() => handleEdit(quote)}
                    title="Edit quote"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn admin-icon-btn-danger"
                    onClick={() => handleDelete(quote)}
                    title="Delete quote"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editingQuote && (
        <LocalizedEditModal
          title="Quote"
          item={editingQuote}
          fields={quoteEditFields}
          imageField={quoteImageField}
          saving={editingSaving}
          error={editingError}
          onClose={closePopup}
          onSave={handlePopupSave}
        />
      )}
    </div>
  );
}

function NovelManager() {
  const [novels, setNovels] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [form, setForm] = useState(emptyNovel);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [editingNovel, setEditingNovel] = useState(null);
  const [editingSaving, setEditingSaving] = useState(false);
  const [editingError, setEditingError] = useState("");
  const [pdfFile, setPdfFile] = useState(null);
  const [existingPdf, setExistingPdf] = useState(null);
  const [pdfProgress, setPdfProgress] = useState(null);
  const [pdfError, setPdfError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(0);
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);

      try {
        const data = await getAdminNovels({
          skip: page * NOVELS_PER_PAGE,
          limit: NOVELS_PER_PAGE,
          query: debouncedQuery,
        });

        if (!cancelled) {
          const nextTotal = Number(data.total) || 0;
          const lastPage = Math.max(
            0,
            Math.ceil(nextTotal / NOVELS_PER_PAGE) - 1,
          );

          if (page > lastPage) {
            setPage(lastPage);
            return;
          }

          setNovels(Array.isArray(data.novels) ? data.novels : []);
          setTotal(nextTotal);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, "Unable to load novels."));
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
  }, [page, debouncedQuery, refreshKey]);

  const pageCount = Math.max(1, Math.ceil(total / NOVELS_PER_PAGE));

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleChapterChange = (index, field, value) => {
    setForm((prev) => {
      const chapters = prev.chapters.map((chapter, chapterIndex) =>
        chapterIndex === index ? { ...chapter, [field]: value } : chapter
      );

      return { ...prev, chapters };
    });
  };

  const addChapter = () => {
    setForm((prev) => ({
      ...prev,
      chapters: [...prev.chapters, { title: "", content: "" }],
    }));
  };

  const removeChapter = (index) => {
    setForm((prev) => ({
      ...prev,
      chapters: prev.chapters.filter(
        (_, chapterIndex) => chapterIndex !== index
      ),
    }));
  };

  const resetForm = () => {
    setForm(emptyNovel);
    setEditingId(null);
    setPdfFile(null);
    setExistingPdf(null);
    setPdfProgress(null);
    setPdfError("");
  };

  const handlePdfSelect = (event) => {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    const message = validatePdfFile(file);

    if (message) {
      setPdfError(message);
      setPdfFile(null);
      setPdfProgress(null);
      return;
    }

    setPdfError("");
    setPdfFile(file);
    setPdfProgress(0);
  };

  const removePdf = () => {
    setPdfFile(null);
    setPdfProgress(null);
    setPdfError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (pdfFile) {
        const saved = await uploadNovelPdf({
          id: editingId,
          novel: form,
          file: pdfFile,
          onProgress: setPdfProgress,
        });

        setNotice(
          editingId
            ? "Novel updated successfully."
            : "Novel created successfully."
        );

        if (!editingId && saved?._id) {
          setPage(0);
        }
      } else if (editingId) {
        await updateNovel(editingId, form);
        setNotice("Novel updated successfully.");
      } else {
        await addNovel(form);
        setPage(0);
        setNotice("Novel created successfully.");
      }

      resetForm();
      setRefreshKey((value) => value + 1);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save novel."));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (novel) => {
    setDetailLoading(true);
    setError("");
    setNotice("");

    try {
      const full = await getNovel(novel._id, { omitCover: false });

      setEditingId(full._id);
      setForm({
        title: full.title || "",
        author: full.author || "",
        category: full.category || "",
        description: full.description || "",
        synopsis: full.synopsis || "",
        coverImage: full.coverImage || "",
        chapters: (full.chapters || []).map((chapter) => ({
          title: chapter.title || "",
          content: chapter.content || "",
        })),
      });
      setExistingPdf(
        full.pdfName
          ? { name: full.pdfName, size: full.pdfSize || 0 }
          : null
      );
      setPdfFile(null);
      setPdfProgress(null);
      setPdfError("");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load novel."));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpen = async (novel) => {
    setDetailLoading(true);
    setEditingError("");

    try {
      const full = await getNovel(novel._id, { omitCover: false });
      setEditingNovel(full);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load novel."));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDelete = async (novel) => {
    if (!window.confirm(`Delete novel "${novel.title}"?`)) {
      return;
    }

    setError("");
    setNotice("");

    try {
      await deleteNovel(novel._id);

      if (editingId === novel._id) {
        resetForm();
      }

      setNotice("Novel deleted successfully.");
      setRefreshKey((value) => value + 1);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete novel."));
    }
  };

  const closePopup = () => {
    setEditingNovel(null);
    setEditingError("");
  };

  const handlePopupSave = async (data) => {
    setEditingSaving(true);
    setEditingError("");

    try {
      await updateNovel(editingNovel._id, data);
      setNotice("Novel updated successfully.");
      closePopup();
      setRefreshKey((value) => value + 1);
    } catch (err) {
      setEditingError(getErrorMessage(err, "Unable to update novel."));
    } finally {
      setEditingSaving(false);
    }
  };

  return (
    <div className="admin-manager">
      <form className="admin-form" onSubmit={handleSubmit}>
        <h2>{editingId ? "Edit Novel" : "Add New Novel"}</h2>

        {error && <p className="admin-error">{error}</p>}
        {notice && <p className="admin-notice">{notice}</p>}

        <label className="admin-field">
          <span>Title</span>
          <div className="admin-input">
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="Novel title"
              required
            />
          </div>
        </label>

        <div className="admin-form-row">
          <label className="admin-field">
            <span>Author</span>
            <div className="admin-input">
              <input
                name="author"
                value={form.author}
                onChange={handleChange}
                placeholder="Author name"
                required
              />
            </div>
          </label>

          <label className="admin-field">
            <span>Category</span>
            <div className="admin-input">
              <input
                name="category"
                value={form.category}
                onChange={handleChange}
                placeholder="e.g. Fantasy"
                required
              />
            </div>
          </label>
        </div>

        <label className="admin-field">
          <span>Description (optional)</span>
          <div className="admin-input admin-input-textarea">
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Short description..."
              rows={3}
            />
          </div>
        </label>

        <label className="admin-field">
          <span>Synopsis / Intro (optional)</span>
          <div className="admin-input admin-input-textarea">
            <textarea
              name="synopsis"
              value={form.synopsis}
              onChange={handleChange}
              placeholder="Small intro shown before reading..."
              rows={4}
            />
          </div>
        </label>

        <label className="admin-field">
          <span>Cover Image URL (optional)</span>
          <div className="admin-input">
            <input
              name="coverImage"
              value={imageUrlInputValue(form.coverImage)}
              onChange={handleChange}
              placeholder="https://..."
            />
          </div>
        </label>

        <LocalizedImageUploadField
          label="Upload cover photo (optional)"
          name="coverImage"
          value={form.coverImage}
          onChange={handleImageChange}
        />

        <PdfUploadField
          label="Upload PDF (optional)"
          file={pdfFile}
          existingPdf={existingPdf}
          progress={pdfProgress}
          error={pdfError}
          onSelect={handlePdfSelect}
          onRemove={removePdf}
        />

        <div className="admin-chapters">
          <div className="admin-chapters-header">
            <span>Chapters</span>
            <button
              type="button"
              className="admin-add-chapter-btn"
              onClick={addChapter}
            >
              <Plus size={15} />
              Add Chapter
            </button>
          </div>

          {form.chapters.length === 0 && (
            <p className="admin-status">No chapters added yet.</p>
          )}

          {form.chapters.map((chapter, index) => (
            <div className="admin-chapter" key={index}>
              <div className="admin-chapter-header">
                <strong>Chapter {index + 1}</strong>
                <button
                  type="button"
                  className="admin-icon-btn admin-icon-btn-danger"
                  onClick={() => removeChapter(index)}
                  title="Remove chapter"
                >
                  <Trash2 size={15} />
                </button>
              </div>

              <div className="admin-input">
                <input
                  value={chapter.title}
                  onChange={(event) =>
                    handleChapterChange(index, "title", event.target.value)
                  }
                  placeholder="Chapter title"
                />
              </div>

              <div className="admin-input admin-input-textarea">
                <textarea
                  value={chapter.content}
                  onChange={(event) =>
                    handleChapterChange(index, "content", event.target.value)
                  }
                  placeholder="Chapter content..."
                  rows={4}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="admin-form-actions">
          <button type="submit" className="admin-save-btn" disabled={saving}>
            <Save size={16} />
            {saving ? "Saving..." : editingId ? "Update Novel" : "Add Novel"}
          </button>

          {editingId && (
            <button
              type="button"
              className="admin-cancel-btn"
              onClick={resetForm}
            >
              <X size={16} />
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="admin-list">
        <div className="admin-list-header">
          <h2>Novels</h2>
          <span className="admin-count">{total} total</span>
        </div>

        <div className="admin-input admin-search-input">
          <Search size={17} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title or author..."
            aria-label="Search novels"
          />
        </div>

        {detailLoading && <p className="admin-status">Loading novel...</p>}

        {loading ? (
          <p className="admin-status">Loading novels...</p>
        ) : novels.length === 0 ? (
          <p className="admin-status">
            {query ? "No novels match your search." : "No novels yet."}
          </p>
        ) : (
          <ul className="admin-items">
            {novels.map((novel) => (
              <li className="admin-item" key={novel._id}>
                <button
                  type="button"
                  className="admin-item-info admin-item-open"
                  onClick={() => handleOpen(novel)}
                  title="Open novel"
                  disabled={detailLoading}
                >
                  <div className="admin-novel-info">
                    <div className="admin-novel-text">
                      <h3 translate="no">{novel.title}</h3>
                      <p className="admin-item-author" translate="no">{novel.author}</p>
                      <div className="admin-category-row" aria-label="Categories">
                        {String(novel.category || "")
                          .split(",")
                          .map((c) => c.trim())
                          .filter(Boolean)
                          .map((c) => (
                            <span key={c} className="admin-category-pill" translate="no">
                              {c}
                            </span>
                          ))}
                      </div>
                      <p className="admin-item-preview" translate="no">{novel.preview}</p>
                      <p className="admin-item-meta">
                        {novel.chapterCount} chapters
                      </p>
                    </div>

                    {novel.hasCover && (
                      <img
                        className="admin-novel-cover"
                        src={`${getNovelCoverUrl(novel._id)}?v=${refreshKey}`}
                        alt={`${novel.title} cover`}
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                  </div>
                </button>

                <div className="admin-item-actions">
                  <button
                    type="button"
                    className="admin-icon-btn"
                    onClick={() => handleEdit(novel)}
                    title="Edit novel"
                    disabled={detailLoading}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn admin-icon-btn-danger"
                    onClick={() => handleDelete(novel)}
                    title="Delete novel"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {!loading && total > 0 && (
          <div className="admin-pagination">
            <button
              type="button"
              className="admin-page-btn"
              onClick={() => setPage((value) => Math.max(0, value - 1))}
              disabled={page === 0}
            >
              Previous
            </button>

            <span className="admin-page-label">
              Page {page + 1} of {pageCount}
            </span>

            <button
              type="button"
              className="admin-page-btn"
              onClick={() =>
                setPage((value) => Math.min(pageCount - 1, value + 1))
              }
              disabled={page >= pageCount - 1}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {editingNovel && (
        <LocalizedEditModal
          title="Novel"
          item={editingNovel}
          fields={novelEditFields}
          imageField={novelImageField}
          saving={editingSaving}
          error={editingError}
          onClose={closePopup}
          onSave={handlePopupSave}
        />
      )}
    </div>
  );
}

const LocalizedImageUploadField = withTranslate(ImageUploadField);
const LocalizedEditModal = withTranslate(EditModal);
const LocalizedPoemManager = withTranslate(PoemManager);
const LocalizedQuoteManager = withTranslate(QuoteManager);
const LocalizedNovelManager = withTranslate(NovelManager);

function Admin() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("poems");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [feedback, setFeedback] = useState([]);
  const [feedbackError, setFeedbackError] = useState("");
  const [deletingFeedback, setDeletingFeedback] = useState("");
  const [viewingFeedback, setViewingFeedback] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.admin) {
          setAdmin(data.admin);
          setProfileError("");
          setProfileNotice("");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const loadFeedback = useCallback(async () => {
    try {
      const data = await getFeedback();
      setFeedback(Array.isArray(data.feedback) ? data.feedback : []);
    } catch {
      setFeedback([]);
    }
  }, []);

  useEffect(() => {
    if (!admin) return;

    const initialTimer = setTimeout(loadFeedback, 0);
    const timer = setInterval(loadFeedback, 15000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(timer);
    };
  }, [admin, loadFeedback]);

  useEffect(() => {
    if (!admin) return;

    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [admin]);

  const unreadFeedback = useMemo(
    () => feedback.filter((item) => !item.isRead),
    [feedback]
  );

  const recentFeedback = useMemo(() => {
    const cutoff = now - 10 * 24 * 60 * 60 * 1000;
    return feedback.filter((item) => {
      const created = new Date(item.createdAt).getTime();
      return Number.isFinite(created) && created >= cutoff;
    });
  }, [feedback, now]);

  const handleOpenFeedback = async () => {
    setTab("feedback");
    setFeedbackError("");

    const unread = feedback.filter((item) => !item.isRead);
    if (unread.length === 0) return;

    setFeedback((current) =>
      current.map((item) =>
        item.isRead ? item : { ...item, isRead: true }
      )
    );

    try {
      await Promise.all(unread.map((item) => markFeedbackRead(item._id)));
    } catch (err) {
      setFeedbackError(getErrorMessage(err, "Unable to update feedback."));
    }
  };

  const handleDeleteFeedback = async (id) => {
    setDeletingFeedback(id);
    setFeedbackError("");

    try {
      await deleteFeedback(id);
      setFeedback((current) => current.filter((item) => item._id !== id));
      setViewingFeedback((current) => (current === id ? "" : current));
    } catch (err) {
      setFeedbackError(getErrorMessage(err, "Unable to delete feedback."));
    } finally {
      setDeletingFeedback("");
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Login failed.");
      }

      setAdmin(data.admin);
      setPassword("");
      setProfileError("");
      setProfileNotice("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(`${API_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setAdmin(null);
      navigate("/");
    }
  };

  const handleProfilePictureChange = async (event) => {
    const input = event.target;
    const file = input.files?.[0];

    input.value = "";

    if (!file) return;

    if (!IMAGE_TYPES.includes(file.type)) {
      setProfileError("Please choose a PNG, JPG, GIF, WEBP, or AVIF image.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setProfileError("Image must be smaller than 5MB.");
      return;
    }

    setProfileSaving(true);
    setProfileError("");
    setProfileNotice("");

    try {
      const image = await compressImageFile(file);
      const data = await updateAdminProfile(image);
      setAdmin(data.admin);
      setProfileNotice("Profile picture updated.");
    } catch (err) {
      setProfileError(getErrorMessage(err, "Unable to read image."));
    } finally {
      setProfileSaving(false);
    }
  };

  if (checking) {
    return (
      <div className="admin-page">
        <p className="admin-status">Checking admin session...</p>
      </div>
    );
  }

  if (admin) {
    const profilePreview = getImageUrl(admin.profilePicture);

    return (
      <div className="admin-dashboard">
        <div className="admin-dashboard-header">
          <div className="admin-dashboard-title">
            <span className="admin-label">
              <Feather size={16} />
              Admin Dashboard
            </span>

            <div className="admin-profile">
              <div className="admin-profile-avatar-wrap">
                <div className="admin-profile-avatar">
                  {profilePreview ? (
                    <img src={profilePreview} alt="Admin profile" />
                  ) : (
                    <Feather size={28} />
                  )}
                </div>

                <label
                  className="admin-profile-camera"
                  title="Change profile picture"
                >
                  <Camera size={12} />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/gif,image/webp,image/avif"
                    disabled={profileSaving}
                    onChange={handleProfilePictureChange}
                  />
                </label>
              </div>

              <div className="admin-profile-info">
                <h1>Welcome, <span translate="no">{admin.name}</span></h1>
                <p className="admin-welcome">
                  Signed in as <strong translate="no">{admin.email}</strong>
                </p>

                {profileError && (
                  <p className="admin-error admin-profile-message">
                    {profileError}
                  </p>
                )}
                {profileNotice && (
                  <p className="admin-notice admin-profile-message">
                    {profileNotice}
                  </p>
                )}
              </div>
            </div>
          </div>

          {unreadFeedback.length > 0 && (
            <button
              type="button"
              className="admin-feedback-notification"
              onClick={handleOpenFeedback}
            >
              <Bell size={16} />
              {unreadFeedback.length} New Feedback
            </button>
          )}

          <button
            type="button"
            className="admin-logout-btn"
            onClick={handleLogout}
          >
            <LogOut size={16} />
            Log out
          </button>
        </div>

        <div className="admin-tabs">
          <button
            type="button"
            className={tab === "poems" ? "admin-tab active" : "admin-tab"}
            onClick={() => setTab("poems")}
          >
            <PenLine size={16} />
            Poems
          </button>

          <button
            type="button"
            className={tab === "novels" ? "admin-tab active" : "admin-tab"}
            onClick={() => setTab("novels")}
          >
            <BookOpen size={16} />
            Novels
          </button>

          <button
            type="button"
            className={tab === "quotes" ? "admin-tab active" : "admin-tab"}
            onClick={() => setTab("quotes")}
          >
            <QuoteIcon size={16} />
            Quotes
          </button>

          <button
            type="button"
            className={tab === "feedback" ? "admin-tab active" : "admin-tab"}
            onClick={handleOpenFeedback}
          >
            <Bell size={16} />
            Feedback
          </button>
        </div>

        {tab === "poems" ? (
          <LocalizedPoemManager />
        ) : tab === "novels" ? (
          <LocalizedNovelManager />
        ) : tab === "quotes" ? (
          <LocalizedQuoteManager />
        ) : (
          <section className="admin-feedback-panel">
            <h2>Feedback List</h2>
            <p className="admin-feedback-note">
              Showing feedback from the last 10 days only.
            </p>

            {feedbackError && <p className="admin-error">{feedbackError}</p>}

            {recentFeedback.length === 0 ? (
              <p className="admin-status">No feedback in the last 10 days.</p>
            ) : (
              <div className="admin-feedback-table-wrap">
                <table className="admin-feedback-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Feedback</th>
                      <th>Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentFeedback.map((item) => (
                      <Fragment key={item._id}>
                        <tr>
                          <td data-label="Name" translate="no">
                            {item.name}
                          </td>
                          <td data-label="Email" translate="no">
                            {item.email}
                          </td>
                          <td
                            data-label="Feedback"
                            className="admin-feedback-message-cell"
                            translate="no"
                          >
                            <span title={item.message}>
                              {item.message.length > 80
                                ? `${item.message.slice(0, 80)}...`
                                : item.message}
                            </span>
                          </td>
                          <td data-label="Date" translate="no">
                            {formatFeedbackDate(item.createdAt)}
                          </td>
                          <td data-label="Action">
                            <div className="admin-feedback-actions">
                              <button
                                type="button"
                                className="admin-feedback-view"
                                onClick={() =>
                                  setViewingFeedback((current) =>
                                    current === item._id ? "" : item._id
                                  )
                                }
                              >
                                <Eye size={14} />
                                View
                              </button>

                              <button
                                type="button"
                                className="admin-feedback-delete"
                                onClick={() => handleDeleteFeedback(item._id)}
                                disabled={deletingFeedback === item._id}
                              >
                                <Trash2 size={14} />
                                {deletingFeedback === item._id
                                  ? "Deleting..."
                                  : "Delete"}
                              </button>
                            </div>
                          </td>
                        </tr>

                        {viewingFeedback === item._id && (
                          <tr className="admin-feedback-details-row">
                            <td colSpan="5" translate="no">
                              <strong>{item.name}</strong>
                              <p>{item.message}</p>
                              <span>{formatFeedbackDate(item.createdAt)}</span>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

      </div>
    );
  }

  return (
    <div className="admin-page">
      <form className="admin-card" onSubmit={handleLogin}>
        <div className="admin-icon">
          <Feather size={30} />
        </div>

        <h1>Admin Login</h1>
        <p className="admin-welcome">
          Sign in with the administrator credentials to continue.
        </p>

        {error && <p className="admin-error">{error}</p>}

        <label className="admin-field">
          <span>Email</span>
          <div className="admin-input">
            <Mail size={17} />
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@example.com"
              autoComplete="username"
              required
            />
          </div>
        </label>

        <label className="admin-field">
          <span>Password</span>
          <div className="admin-input">
            <Lock size={17} />
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
          </div>
        </label>

        <button
          type="submit"
          className="admin-login-btn"
          disabled={loading}
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}

export default Admin;
