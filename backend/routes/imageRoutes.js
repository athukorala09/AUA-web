const express = require("express");
const { storage, parseDataUrl, isExternalImage } = require("../services/imageStorage");

function createImageRouter(imageStorage = storage) {
  const router = express.Router();
  router.get("/:id", (req, res) => {
    if (!imageStorage.isImageId(req.params.id)) {
      return res.status(404).json({ message: "Image not found." });
    }
    res.set("X-Content-Type-Options", "nosniff");
    res.type(imageStorage.getMime(req.params.id));
    res.sendFile(imageStorage.getPath(req.params.id), {
      maxAge: "1y",
      immutable: true,
      dotfiles: "deny",
    }, (error) => {
      if (!error || res.headersSent) return;
      res.removeHeader("Cache-Control");
      res.removeHeader("Content-Type");
      res.status(error.status === 404 ? 404 : 500).json({ message: "Unable to load image." });
    });
  });
  return router;
}

function sendImage(res, value) {
  if (storage.isImageId(value)) {
    res.set("Cache-Control", "no-store");
    return res.redirect(302, `/api/images/${value}`);
  }
  if (isExternalImage(value)) {
    res.set("Cache-Control", "no-store");
    return res.redirect(302, value);
  }
  if (typeof value === "string" && value.startsWith("data:")) {
    const image = parseDataUrl(value);
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");
    return res.type(image.mime).send(image.buffer);
  }
  res.removeHeader("Cache-Control");
  return res.status(404).json({ message: "Image not found." });
}

module.exports = { createImageRouter, sendImage };
