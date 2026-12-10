const express = require("express");
const { readJson, writeJson } = require("../utils/jsonStore");

const router = express.Router();

// Get all old-age homes (with optional search & city filter)
router.get("/homes", (req, res) => {
  const { search = "", city = "" } = req.query;
  let homes = readJson("oldAgeHomes.json");

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    homes = homes.filter(
      (h) =>
        (h.name && h.name.toLowerCase().includes(q)) ||
        (h.city && h.city.toLowerCase().includes(q)) ||
        (h.address && h.address.toLowerCase().includes(q))
    );
  }

  if (city.trim()) {
    const c = city.trim().toLowerCase();
    homes = homes.filter((h) => h.city && h.city.toLowerCase() === c);
  }

  res.json({ homes });
});

// Get single old-age home by ID
router.get("/homes/:id", (req, res) => {
  const homes = readJson("oldAgeHomes.json");
  const home = homes.find((h) => h.id === req.params.id);
  if (!home) {
    return res.status(404).json({ error: "Old-age home not found" });
  }
  res.json({ home });
});

// Get all volunteer activities
router.get("/activities", (req, res) => {
  const activities = readJson("activities.json");
  res.json({ activities });
});

// Submit Contact Us form -> saves to data/messages.json
router.post("/contact", (req, res) => {
  const { name, email, subject, message } = req.body;

  if (!name || !name.trim() || !email || !email.trim() || !subject || !subject.trim() || !message || !message.trim()) {
    return res.status(400).json({ error: "All fields (Name, Email, Subject, Message) are required." });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  const messages = readJson("messages.json");
  const newMessage = {
    id: "msg-" + Date.now(),
    name: name.trim(),
    email: email.trim(),
    subject: subject.trim(),
    message: message.trim(),
    createdAt: new Date().toISOString()
  };

  messages.push(newMessage);
  writeJson("messages.json", messages);

  res.status(201).json({
    message: "Thank you! Your message has been received and saved.",
    record: newMessage
  });
});

module.exports = router;