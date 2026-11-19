const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|gif|webp|avif)$/;
const IMAGE_MIME_TYPES = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif" };

const invalidImage = (message = "Invalid image. Choose a PNG, JPG, GIF, WEBP, or AVIF image.") =>
  Object.assign(new Error(message), { status: 400 });

function detectImageType(buffer) {
  // Match supported image signatures rather than trusting a legacy MIME label.
  // https://mimesniff.spec.whatwg.org/#matching-an-image-type-pattern
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return { extension: "png", mime: "image/png" };
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { extension: "jpg", mime: "image/jpeg" };
  }
  if (["GIF87a", "GIF89a"].includes(buffer.toString("latin1", 0, 6))) {
    return { extension: "gif", mime: "image/gif" };
  }
  if (buffer.toString("latin1", 0, 4) === "RIFF" && buffer.toString("latin1", 8, 14) === "WEBPVP") {
    return { extension: "webp", mime: "image/webp" };
  }
  // AVIF uses an ISO BMFF file-type box with an avif/avis major or compatible brand.
  // https://aomediacodec.github.io/av1-avif/#brands
  if (buffer.length >= 16 && buffer.toString("latin1", 4, 8) === "ftyp") {
    const size = buffer.readUInt32BE(0);
    if (size >= 16 && size <= buffer.length && size % 4 === 0) {
      for (let offset = 8; offset < size; offset += 4) {
        if (offset === 12) continue; // Minor version is not a brand.
        if (["avif", "avis"].includes(buffer.toString("latin1", offset, offset + 4))) {
          return { extension: "avif", mime: "image/avif" };
        }
      }
    }
  }
  throw invalidImage("Image data is not a supported PNG, JPG, GIF, WEBP, or AVIF file. It may be damaged or use an unsupported format.");
}

function parseDataUrl(value) {
  const match = /^data:(image\/(?:png|jpe?g|gif|webp|avif));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw invalidImage();
  if (match[2].length > Math.ceil(MAX_IMAGE_SIZE / 3) * 4) {
    throw invalidImage("Image must be 5MB or smaller.");
  }
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > MAX_IMAGE_SIZE || buffer.toString("base64") !== match[2]) {
    throw invalidImage();
  }
  return { buffer, ...detectImageType(buffer) };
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
    getMime(id) {
      getPath(id); // Validate before looking up the extension.
      return IMAGE_MIME_TYPES[path.extname(id).slice(1)];
    },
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
