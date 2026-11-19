
const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGO_URI;

    if (!mongoURI) {
      throw new Error("MONGO_URI is missing. Check your .env file.");
    }

    if (
      !mongoURI.startsWith("mongodb://") &&
      !mongoURI.startsWith("mongodb+srv://")
    ) {
      throw new Error("Invalid MongoDB connection URL.");
    }

    console.log("Connecting to MongoDB Atlas...");
    console.log("Node.js version:", process.version);
    console.log("Mongoose version:", mongoose.version);

    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 20000,
      connectTimeoutMS: 20000,
    });

    console.log("MongoDB Atlas Connected Successfully!");

  } catch (error) {
    console.error("MongoDB Connection Error Details:");
    console.error(error);

    if (error.cause) {
      console.error("Underlying error:", error.cause);
    }

    throw error;
  }
};

module.exports = connectDB;










