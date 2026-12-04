const jwt = require("jsonwebtoken");
const Reader = require("../models/Reader");

const protectReader = async (req, res, next) => {
  try {
    const token = req.cookies?.readerToken;

    if (!token) {
      return res.status(401).json({
        message: "Please sign in to continue.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "reader") {
      return res.status(403).json({
        message: "Access denied.",
      });
    }

    const reader = await Reader.findById(decoded.id);

    if (!reader) {
      return res.status(401).json({
        message: "Reader account not found.",
      });
    }

    req.reader = reader;

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired session.",
    });
  }
};

module.exports = protectReader;
