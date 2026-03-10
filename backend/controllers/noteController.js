const Note = require("../models/note");

const get_all_notes = (req, res) => {
  const userId = req.user.id;
  Note.find({ user: userId })
    .sort({ createdAt: -1 })
    .then((result) => {
      if (result.length > 0) {
        res.json({
          msg: "All notes have been fetched successfully!",
          content: result,
        });
      } else {
        res.json({ msg: "No notes to show!" });
      }
    })
    .catch((error) => res.json({ msg: error.message }));
};

const add_note = (req, res) => {
  const userId = req.user.id;
  const noteData = {
    ...req.body,
    user: userId,
  };
  let note = new Note(noteData);
  note
    .save()
    .then((result) => {
      res.json({
        msg: "Your note was saved successfully!",
        content: result,
      });
    })
    .catch((error) => res.json({ msg: error.message }));
};

const get_one_note = (req, res) => {
  const id = req.params.id;
  const userId = req.user.id;
  Note.findOne({ _id: id, user: userId })
    .then((result) => {
      if (result != null) {
        res.json({
          msg: "The note was fetched successfully!",
          content: result,
        });
      } else {
        res.json({ msg: "This note doesn't exits!" });
      }
    })
    .catch((error) => res.json({ msg: error.message }));
};

const update_note = (req, res) => {
  const id = req.params.id;
  const userId = req.user.id;
  Note.findOneAndUpdate({ _id: id, user: userId }, req.body, { new: true })
    .then((result) => {
      if (result != null) {
        res.json({
          msg: "The note was updated successfully!",
          content: result,
        });
      } else {
        res.json({ msg: "This note doesn't exist!" });
      }
    })
    .catch((error) => res.json({ msg: error.message }));
};

const delete_note = (req, res) => {
  const id = req.params.id;
  const userId = req.user.id;
  Note.findOneAndDelete({ _id: id, user: userId })
    .then((result) => {
      if (result != null) {
        res.json({ msg: "The note was successfully deleted!" });
      } else {
        res.json({ msg: "This note doesn't exist!" });
      }
    })
    .catch((error) => res.json({ msg: error.message }));
};

// Filter notes by search query
const filter_notes = (req, res) => {
  const userId = req.user.id;
  const { search, category, dateFrom, dateTo } = req.query;
  
  let query = { user: userId };
  
  // Search in title and details
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: "i" } },
      { details: { $regex: search, $options: "i" } }
    ];
  }
  
  // Date filter
  if (dateFrom || dateTo) {
    query.createdAt = {};
    if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
    if (dateTo) query.createdAt.$lte = new Date(dateTo);
  }
  
  Note.find(query)
    .sort({ createdAt: -1 })
    .then((result) => {
      res.json({
        msg: `Found ${result.length} note(s)`,
        content: result,
      });
    })
    .catch((error) => res.json({ msg: error.message }));
};

module.exports = {
  get_all_notes,
  add_note,
  get_one_note,
  update_note,
  delete_note,
  filter_notes,
};
