const express = require("express");
const router = express.Router();
const { processUserMessage } = require("../agent/noteAgent");
const authMiddleware = require("../middlewares/authMiddleware");

// Chat with the AI agent - requires authentication
router.post("/chat", authMiddleware, async (req, res) => {
  try {
    const { message } = req.body;
    const userId = req.user.id;

    if (!message) {
      return res.status(400).json({ success: false, message: "Message is required" });
    }

    const result = await processUserMessage(message, userId);
    res.json(result);
  } catch (error) {
    console.error("Agent route error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
});

module.exports = router;

