const express = require("express");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const path = require("path");
const { readJson, writeJson } = require("../utils/jsonStore");
const { requireLogin, requireAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

// Multer configuration for uploading old-age home photographs into public/images
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "..", "..", "public", "images"));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || ".png").toLowerCase();
    cb(null, "home-" + Date.now() + ext);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [".png", ".jpg", ".jpeg", ".webp", ".svg"];
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error("Only PNG, JPG, JPEG, WEBP, or SVG images are allowed."));
    }
    cb(null, true);
  }
});

// Admin login
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }

    const admins = readJson("admins.json");
    const admin = admins.find(
      (a) => a.username.toLowerCase() === username.trim().toLowerCase()
    );

    if (!admin) {
      return res.status(401).json({ error: "Invalid admin username or password." });
    }

    const isMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid admin username or password." });
    }

    req.session.user = {
      id: admin.id,
      role: "admin",
      username: admin.username,
      name: admin.name
    };

    res.json({
      message: "Admin login successful! Redirecting to Admin Dashboard...",
      admin: { id: admin.id, username: admin.username, name: admin.name }
    });
  } catch (err) {
    console.error("Admin login error:", err);
    res.status(500).json({ error: "Admin login failed." });
  }
});

// Admin logout
router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ message: "Admin logged out successfully." });
  });
});

// Admin overview metrics + all records
router.get("/overview", requireLogin, requireAdmin, (req, res) => {
  const users = readJson("users.json").map(({ passwordHash, ...safeUser }) => safeUser);
  const homes = readJson("oldAgeHomes.json");
  const applications = readJson("applications.json").sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  const activities = readJson("activities.json");
  const messages = readJson("messages.json").sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  const stats = {
    totalVolunteers: users.length,
    verifiedVolunteers: users.filter((u) => u.aadhaarVerified).length,
    pendingVolunteers: users.filter((u) => u.approvalStatus === "Pending").length,
    approvedVolunteers: users.filter((u) => u.approvalStatus === "Approved").length,
    totalHomes: homes.length,
    totalApplications: applications.length,
    pendingApplications: applications.filter((a) => a.status === "Pending").length,
    completedActivities: applications.filter((a) => a.status === "Completed").length
  };

  res.json({
    admin: req.session.user,
    stats,
    volunteers: users,
    homes,
    applications,
    activities,
    messages
  });
});

// A. Volunteer Management: Approve / Reject / Suspend
router.patch("/volunteers/:id/status", requireLogin, requireAdmin, (req, res) => {
  const { approvalStatus, accountStatus } = req.body;
  const users = readJson("users.json");
  const idx = users.findIndex((u) => u.id === req.params.id);

  if (idx === -1) {
    return res.status(404).json({ error: "Volunteer not found." });
  }

  if (approvalStatus && ["Pending", "Approved", "Rejected"].includes(approvalStatus)) {
    users[idx].approvalStatus = approvalStatus;
  }

  if (accountStatus && ["Active", "Suspended"].includes(accountStatus)) {
    users[idx].accountStatus = accountStatus;
  }

  writeJson("users.json", users);
  res.json({ message: "Volunteer status updated successfully." });
});

// B. Old-Age Home Management: Create with optional photo upload
router.post("/homes", requireLogin, requireAdmin, upload.single("photo"), (req, res) => {
  const {
    name,
    address,
    city,
    state,
    contact,
    email,
    residentsCount,
    facilities,
    description,
    website
  } = req.body;

  if (!name || !address || !city || !state || !contact) {
    return res.status(400).json({
      error: "Home Name, Address, City, State, and Contact Number are required."
    });
  }

  const homes = readJson("oldAgeHomes.json");
  const facilitiesArray = String(facilities || "")
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);

  const newHome = {
    id: "home-" + Date.now(),
    isSample: false,
    name: name.trim(),
    image: req.file ? "/images/" + req.file.filename : "/images/sample-home-1.svg",
    address: address.trim(),
    city: city.trim(),
    state: state.trim(),
    contact: contact.trim(),
    email: (email || "").trim(),
    residentsCount: Number(residentsCount) || 0,
    facilities: facilitiesArray,
    description: (description || "").trim(),
    website: (website || "").trim()
  };

  homes.push(newHome);
  writeJson("oldAgeHomes.json", homes);

  res.status(201).json({ message: "Old-age home added successfully.", home: newHome });
});

// Edit old-age home (with optional new photo upload)
router.put("/homes/:id", requireLogin, requireAdmin, upload.single("photo"), (req, res) => {
  const homes = readJson("oldAgeHomes.json");
  const idx = homes.findIndex((h) => h.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: "Old-age home not found." });
  }

  const {
    name,
    address,
    city,
    state,
    contact,
    email,
    residentsCount,
    facilities,
    description,
    website
  } = req.body;

  const current = homes[idx];
  const facilitiesArray =
    facilities !== undefined
      ? String(facilities)
          .split(",")
          .map((f) => f.trim())
          .filter(Boolean)
      : current.facilities;

  homes[idx] = {
    ...current,
    name: name ? name.trim() : current.name,
    image: req.file ? "/images/" + req.file.filename : current.image,
    address: address ? address.trim() : current.address,
    city: city ? city.trim() : current.city,
    state: state ? state.trim() : current.state,
    contact: contact ? contact.trim() : current.contact,
    email: email !== undefined ? email.trim() : current.email,
    residentsCount: residentsCount !== undefined ? Number(residentsCount) || 0 : current.residentsCount,
    facilities: facilitiesArray,
    description: description !== undefined ? description.trim() : current.description,
    website: website !== undefined ? website.trim() : current.website
  };

  writeJson("oldAgeHomes.json", homes);
  res.json({ message: "Old-age home updated successfully.", home: homes[idx] });
});

// Delete old-age home
router.delete("/homes/:id", requireLogin, requireAdmin, (req, res) => {
  const homes = readJson("oldAgeHomes.json");
  const filtered = homes.filter((h) => h.id !== req.params.id);
  if (filtered.length === homes.length) {
    return res.status(404).json({ error: "Old-age home not found." });
  }
  writeJson("oldAgeHomes.json", filtered);
  res.json({ message: "Old-age home deleted successfully." });
});

// C. Application Management: Approve / Reject / Completed
router.patch("/applications/:id/status", requireLogin, requireAdmin, (req, res) => {
  const { status } = req.body;
  if (!["Pending", "Approved", "Rejected", "Completed"].includes(status)) {
    return res.status(400).json({ error: "Invalid application status." });
  }

  const applications = readJson("applications.json");
  const idx = applications.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: "Application not found." });
  }

  applications[idx].status = status;
  writeJson("applications.json", applications);
  res.json({ message: `Application marked as ${status}.` });
});

// D. Activity Management: Add / Edit / Delete
router.post("/activities", requireLogin, requireAdmin, (req, res) => {
  const { title, description } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: "Activity title is required." });
  }

  const activities = readJson("activities.json");
  const newActivity = {
    id: "act-" + Date.now(),
    title: title.trim(),
    description: (description || "").trim()
  };

  activities.push(newActivity);
  writeJson("activities.json", activities);
  res.status(201).json({ message: "Activity added successfully.", activity: newActivity });
});

router.put("/activities/:id", requireLogin, requireAdmin, (req, res) => {
  const { title, description } = req.body;
  const activities = readJson("activities.json");
  const idx = activities.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: "Activity not found." });
  }

  if (title && title.trim()) activities[idx].title = title.trim();
  if (description !== undefined) activities[idx].description = description.trim();

  writeJson("activities.json", activities);
  res.json({ message: "Activity updated successfully.", activity: activities[idx] });
});

router.delete("/activities/:id", requireLogin, requireAdmin, (req, res) => {
  const activities = readJson("activities.json");
  const filtered = activities.filter((a) => a.id !== req.params.id);
  if (filtered.length === activities.length) {
    return res.status(404).json({ error: "Activity not found." });
  }
  writeJson("activities.json", filtered);
  res.json({ message: "Activity deleted successfully." });
});

module.exports = router;