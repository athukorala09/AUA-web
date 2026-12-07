const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const Reader = require("../models/Reader");

const verify = async (req, token, expectedRole, Model, requestKey) => {
  if (!token) return false;

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== expectedRole) return false;

    const account = await Model.findById(decoded.id);

    if (!account) return false;

    req[requestKey] = account;
    return true;
  } catch {
    return false;
  }
};

const protectPdfAccess = async (req, res, next) => {
  if (
    await verify(req, req.cookies?.adminToken, "admin", Admin, "admin")
  ) {
    return next();
  }

  if (
    await verify(req, req.cookies?.readerToken, "reader", Reader, "reader")
  ) {
    return next();
  }

  return res.status(401).json({
    message: "Please sign in to read this novel.",
  });
};

module.exports = protectPdfAccess;
