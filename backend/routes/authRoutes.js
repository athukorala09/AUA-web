const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const Admin = require("../models/Admin");
const protectAdmin = require("../middleware/authMiddleware");

const router = express.Router();

const adminResponse = (admin) => ({
  id: admin._id,
  name: admin.name,
  email: admin.email,
  profilePicture: admin.profilePicture || "",
});

// ADMIN LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Please enter email and password.",
      });
    }

    const admin = await Admin.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!admin) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      admin.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const token = jwt.sign(
      {
        id: admin._id,
        role: admin.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
      }
    );

    res.cookie("adminToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 24 * 60 * 60 * 1000,
      path: "/",
    });

    res.status(200).json({
      message: "Login successful!",
      admin: adminResponse(admin),
    });
  } catch (error) {
    console.error("Admin login error:", error);

    res.status(500).json({
      message: "Server error. Please try again.",
    });
  }
});

// CHECK ADMIN LOGIN
router.get("/me", protectAdmin, (req, res) => {
  res.status(200).json({
    admin: adminResponse(req.admin),
  });
});

// GET MY STORY IMAGE
router.get("/about-image", async (req, res) => {
  try {
    const admin = await Admin.findOne({ role: "admin" }).select(
      "aboutStoryImage"
    );

    res.status(200).json({
      image: admin?.aboutStoryImage || "",
    });
  } catch (error) {
    console.error("About story image fetch error:", error);

    res.status(500).json({
      message: "Unable to load My Story image.",
    });
  }
});

// UPDATE MY STORY IMAGE
router.put("/about-image", protectAdmin, async (req, res) => {
  try {
    const { image } = req.body;

    if (typeof image !== "string") {
      return res.status(400).json({
        message: "Please provide an image.",
      });
    }

    if (
      image &&
      !/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(image)
    ) {
      return res.status(400).json({
        message: "Invalid image format.",
      });
    }

    req.admin.aboutStoryImage = image;
    await req.admin.save();

    res.status(200).json({
      message: "My Story image updated successfully.",
      image: req.admin.aboutStoryImage,
    });
  } catch (error) {
    console.error("About story image update error:", error);

    res.status(500).json({
      message: "Unable to update My Story image.",
    });
  }
});

// UPDATE ADMIN PROFILE PICTURE
router.put("/profile", protectAdmin, async (req, res) => {
  try {
    const { profilePicture } = req.body;

    if (typeof profilePicture !== "string") {
      return res.status(400).json({
        message: "Please provide a profile picture.",
      });
    }

    if (
      profilePicture &&
      !/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(
        profilePicture
      )
    ) {
      return res.status(400).json({
        message: "Invalid image format.",
      });
    }

    req.admin.profilePicture = profilePicture;
    await req.admin.save();

    res.status(200).json({
      message: "Profile picture updated successfully.",
      admin: adminResponse(req.admin),
    });
  } catch (error) {
    console.error("Admin profile update error:", error);

    res.status(500).json({
      message: "Unable to update profile picture.",
    });
  }
});

// ADMIN LOGOUT
router.post("/logout", (req, res) => {
  res.clearCookie("adminToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  res.json({
    message: "Logged out successfully.",
  });
});

module.exports = router;