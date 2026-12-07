const BACKEND_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
export const API_URL = `${BACKEND_URL}/api`;

export const isStoredImageId = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|gif|webp|avif)$/.test(value);

export const getImageUrl = (value) => {
  if (!value) return "";
  if (isStoredImageId(value)) {
    return `${API_URL}/images/${value}`;
  }
  return value;
};

const request = async (path, options = {}) => {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
};

// Poems
export const getPoems = async ({ omitImage = false } = {}) => {
  const query = omitImage ? "?omitImage=1" : "";
  return request(`/poems${query}`);
};

export const getPoemPreviews = async ({
  skip = 0,
  limit = 5,
  query = "",
  sort = "",
} = {}) => {
  const params = new URLSearchParams({ skip: String(skip), limit: String(limit) });

  if (query) params.set("q", query);
  if (sort) params.set("sort", sort);

  return request(`/poems/preview?${params.toString()}`);
};

export const getPoemImageUrl = (id) => `${API_URL}/poems/${id}/image`;

export const addPoem = async (poemData) => {
  return request("/poems", {
    method: "POST",
    body: JSON.stringify(poemData),
  });
};

export const updatePoem = async (id, poemData) => {
  return request(`/poems/${id}`, {
    method: "PUT",
    body: JSON.stringify(poemData),
  });
};

export const deletePoem = async (id) => {
  return request(`/poems/${id}`, {
    method: "DELETE",
  });
};

export const getPoem = async (id) => {
  return request(`/poems/${id}`);
};

// Comments
export const getComments = async (poemId) => {
  return request(`/comments/${poemId}`);
};

export const addComment = async (poemId, commentData) => {
  return request(`/comments/${poemId}`, {
    method: "POST",
    body: JSON.stringify(commentData),
  });
};

export const getNovelComments = async (novelId) => {
  return request(`/comments/novel/${novelId}`);
};

export const addNovelComment = async (novelId, commentData) => {
  return request(`/comments/novel/${novelId}`, {
    method: "POST",
    body: JSON.stringify(commentData),
  });
};

// Novels
export const getNovels = async () => {
  return request("/novels");
};

export const getAdminNovels = async ({
  skip = 0,
  limit = 10,
  query = "",
} = {}) => {
  const params = new URLSearchParams({
    skip: String(skip),
    limit: String(limit),
  });

  if (query) params.set("q", query);

  return request(`/novels/admin/list?${params.toString()}`);
};

export const getNovelCoverUrl = (id) => `${API_URL}/novels/${id}/cover`;

export const getNovelPreviews = async ({
  skip = 0,
  limit = 5,
  query = "",
  sort = "",
} = {}) => {
  const params = new URLSearchParams({ skip: String(skip), limit: String(limit) });

  if (query) params.set("q", query);
  if (sort) params.set("sort", sort);

  return request(`/novels/preview?${params.toString()}`);
};

export const getNovel = async (id, { omitCover = true } = {}) => {
  const query = omitCover ? "?omitCover=1" : "";

  return request(`/novels/${id}${query}`);
};

export const addNovel = async (novelData) => {
  return request("/novels", {
    method: "POST",
    body: JSON.stringify(novelData),
  });
};

export const updateNovel = async (id, novelData) => {
  return request(`/novels/${id}`, {
    method: "PUT",
    body: JSON.stringify(novelData),
  });
};

export const MAX_PDF_SIZE = 50 * 1024 * 1024;

export const validatePdfFile = (file) => {
  if (!file) return "Please choose a PDF file.";

  const extension = file.name.split(".").pop()?.toLowerCase();

  if (file.type !== "application/pdf" && extension !== "pdf") {
    return "Only PDF files are allowed.";
  }

  if (file.size > MAX_PDF_SIZE) {
    return "PDF files must be 50MB or smaller.";
  }

  return "";
};

export const uploadNovelPdf = ({ id = null, novel, file, onProgress }) =>
  new Promise((resolve, reject) => {
    const form = new FormData();

    Object.entries(novel).forEach(([key, value]) => {
      if (["pdfFile", "pdfName", "pdfSize"].includes(key)) return;

      form.append(
        key,
        value && typeof value === "object"
          ? JSON.stringify(value)
          : String(value ?? ""),
      );
    });

    form.append("pdf", file, file.name);

    const xhr = new XMLHttpRequest();
    xhr.open(id ? "PUT" : "POST", `${API_URL}/novels${id ? `/${id}` : ""}`);
    xhr.withCredentials = true;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      let data;

      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = {};
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve(data);
      } else {
        reject(new Error(data.message || "Unable to save novel."));
      }
    };

    xhr.onerror = () => reject(new Error("Unable to save novel."));
    xhr.send(form);
  });

export const fetchNovelPdf = async (novelId) => {
  const response = await fetch(`${API_URL}/novels/${novelId}/pdf`, {
    credentials: "include",
    headers: { "x-novel-pdf-request": "1" },
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Unable to load PDF.");
  }

  return response.arrayBuffer();
};

export const deleteNovel = async (id) => {
  return request(`/novels/${id}`, {
    method: "DELETE",
  });
};

// Reactions
export const getReactions = async (targetType, clientId) => {
  const params = new URLSearchParams({ clientId });
  return request(`/reactions/${targetType}?${params.toString()}`);
};

export const setReaction = async (payload) => {
  return request("/reactions", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
};

// Quotes
export const getQuotes = async () => {
  return request("/quotes");
};

export const addQuote = async (quoteData) => {
  return request("/quotes", {
    method: "POST",
    body: JSON.stringify(quoteData),
  });
};

export const updateQuote = async (id, quoteData) => {
  return request(`/quotes/${id}`, {
    method: "PUT",
    body: JSON.stringify(quoteData),
  });
};

export const deleteQuote = async (id) => {
  return request(`/quotes/${id}`, {
    method: "DELETE",
  });
};

// Feedback
export const submitFeedback = async (feedbackData) => {
  return request("/feedback", {
    method: "POST",
    body: JSON.stringify(feedbackData),
  });
};

export const getFeedback = async () => {
  return request("/feedback");
};

export const markFeedbackRead = async (id) => {
  return request(`/feedback/${id}/read`, {
    method: "PUT",
  });
};

export const deleteFeedback = async (id) => {
  return request(`/feedback/${id}`, {
    method: "DELETE",
  });
};

// About
export const getAboutStoryImage = async () => {
  return request("/auth/about-image");
};

export const updateAboutStoryImage = async (image) => {
  return request("/auth/about-image", {
    method: "PUT",
    body: JSON.stringify({ image }),
  });
};

// Reader accounts
export const registerReader = async ({ name, email, password }) => {
  return request("/reader/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
};

export const loginReader = async ({ email, password }) => {
  return request("/reader/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
};

export const getReaderSession = async () => {
  return request("/reader/me");
};

export const readerLogout = async () => {
  return request("/reader/logout", {
    method: "POST",
  });
};

// Bookmarks
export const getBookmarks = async () => {
  return request("/bookmarks");
};

export const getBookmark = async (novelId) => {
  return request(`/bookmarks/${novelId}`);
};

export const saveBookmark = async (novelId, progress) => {
  return request(`/bookmarks/${novelId}`, {
    method: "PUT",
    body: JSON.stringify(progress),
  });
};

export const removeBookmark = async (novelId) => {
  return request(`/bookmarks/${novelId}`, {
    method: "DELETE",
  });
};

// Admin
export const getAdminSession = async () => {
  return request("/auth/me");
};

export const adminLogout = async () => {
  return request("/auth/logout", {
    method: "POST",
  });
};

export const updateAdminProfile = async (profilePicture) => {
  return request("/auth/profile", {
    method: "PUT",
    body: JSON.stringify({ profilePicture }),
  });
};

export default request;
