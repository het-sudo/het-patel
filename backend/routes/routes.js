const express = require("express");
const router = express.Router();

const message = require("../controllers/messageController");
const note = require("../controllers/noteController");
const authMiddleware = require("../middlewares/authMiddleware");

// Feedback route - no auth required
router.post("/feedback", message.submit_feedback);

// All note routes require authentication
router.get("/getallnotes", authMiddleware, note.get_all_notes);
router.get("/filter", authMiddleware, note.filter_notes);
router.get("/get/:id", authMiddleware, note.get_one_note);
router.post("/add", authMiddleware, note.add_note);
router.delete("/delete/:id", authMiddleware, note.delete_note);
router.put("/update/:id", authMiddleware, note.update_note);

module.exports = router;
