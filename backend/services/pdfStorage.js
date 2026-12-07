const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const MAX_PDF_SIZE = 50 * 1024 * 1024;
const PDF_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$/i;
const PDF_DIRECTORY = path.join(__dirname, "..", "uploads", "pdfs");

const isPdfId = (value) =>
  typeof value === "string" && PDF_ID.test(value);

const getPath = (id) => {
  if (!isPdfId(id)) {
    throw new Error("Invalid PDF reference.");
  }

  return path.join(PDF_DIRECTORY, path.basename(id));
};

const assertPdf = (file) => {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new Error("Please choose a PDF file.");
  }

  if (file.size > MAX_PDF_SIZE) {
    throw new Error("PDF files must be 50MB or smaller.");
  }

  const extension = path.extname(file.originalname || "").toLowerCase();
  const signature = file.buffer.subarray(0, 5).toString("latin1");

  if (
    (file.mimetype && file.mimetype !== "application/pdf") ||
    (extension && extension !== ".pdf") ||
    signature !== "%PDF-"
  ) {
    throw new Error("Only PDF files are allowed.");
  }
};

const prepare = async (file, storageDirectory = PDF_DIRECTORY) => {
  assertPdf(file);

  const id = `${crypto.randomUUID()}.pdf`;
  const directory = path.resolve(storageDirectory);
  const destination = path.join(directory, path.basename(id));

  await fs.promises.mkdir(directory, { recursive: true });
  await fs.promises.writeFile(destination, file.buffer, { flag: "wx" });

  return {
    id,
    name: path.basename(file.originalname || "novel.pdf"),
    size: file.size,
  };
};

const remove = async (id, storageDirectory = PDF_DIRECTORY) => {
  if (!isPdfId(id)) return;

  try {
    await fs.promises.unlink(path.join(path.resolve(storageDirectory), path.basename(id)));
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Unable to remove unused PDF:", error.message);
    }
  }
};

const sendPdf = async (res, id, storageDirectory = PDF_DIRECTORY) => {
  const location = path.join(path.resolve(storageDirectory), path.basename(getPath(id)));

  try {
    await fs.promises.access(location);
  } catch {
    return false;
  }

  res.status(200);
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  });

  fs.createReadStream(location)
    .on("error", (error) => {
      console.error("Unable to stream PDF:", error.message);
      if (!res.headersSent) {
        res.status(500).json({ message: "Unable to read PDF." });
      } else {
        res.destroy();
      }
    })
    .pipe(res);

  return true;
};

module.exports = {
  MAX_PDF_SIZE,
  isPdfId,
  prepare,
  remove,
  sendPdf,
};
