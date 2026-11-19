const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|gif|webp)$/;
const MIME_EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
};

const invalidImage = (message = "Invalid image. Choose a PNG, JPG, GIF, or WEBP image.") =>
  Object.assign(new Error(message), { status: 400 });

function parseDataUrl(value) {
  const match = /^data:(image\/(?:png|jpe?g|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw invalidImage();
  if (match[2].length > Math.ceil(MAX_IMAGE_SIZE / 3) * 4) {
    throw invalidImage("Image must be 5MB or smaller.");
  }
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > MAX_IMAGE_SIZE || buffer.toString("base64") !== match[2]) {
    throw invalidImage();
  }
  const extension = MIME_EXTENSIONS[match[1]];
  const valid = {
    png: buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    jpg: buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
    gif: ["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6)),
    webp: buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP",
  }[extension];
  if (!valid) throw invalidImage("Image contents do not match its file type.");
  return { buffer, extension, mime: match[1] === "image/jpg" ? "image/jpeg" : match[1] };
}

function isExternalImage(value) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function createImageStorage(directory = path.join(__dirname, "../uploads/images")) {
  const getPath = (id) => {
    if (typeof id !== "string" || !IMAGE_ID.test(id)) throw invalidImage("Invalid image ID.");
    return path.join(directory, id);
  };

  return {
    directory,
    getPath,
    isImageId: (value) => typeof value === "string" && IMAGE_ID.test(value),
    async prepare(value, previous = "") {
      if (typeof value !== "string") throw invalidImage();
      if (!value || isExternalImage(value)) return { value, created: false };
      if (IMAGE_ID.test(value)) {
        // IDs may only retain the current image; they cannot claim another file.
        if (value !== previous) throw invalidImage("Please upload a new image instead of supplying an image ID.");
        await fs.access(getPath(value));
        return { value, created: false };
      }
      const { buffer, extension } = parseDataUrl(value);
      await fs.mkdir(directory, { recursive: true });
      const id = `${randomUUID()}.${extension}`;
      await fs.writeFile(getPath(id), buffer, { flag: "wx" });
      return { value: id, created: true };
    },
    async remove(id) {
      if (!this.isImageId(id)) return;
      await fs.rm(getPath(id), { force: true });
    },
  };
}

const storage = createImageStorage();
module.exports = { storage, createImageStorage, parseDataUrl, isExternalImage, MAX_IMAGE_SIZE };
