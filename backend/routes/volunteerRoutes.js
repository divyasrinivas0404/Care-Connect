const express = require("express");
const bcrypt = require("bcryptjs");
const { readJson, writeJson } = require("../utils/jsonStore");
const {
  requireLogin,
  requireVolunteer,
  requireApprovedVolunteer
} = require("../middleware/authMiddleware");

const router = express.Router();

// Volunteer login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email address and password are required." });
    }

    const users = readJson("users.json");
    const normalizedEmail = email.trim().toLowerCase();
    const user = users.find((u) => u.email.toLowerCase() === normalizedEmail);

    if (!user) {
      return res.status(401).json({ error: "Invalid email address or password." });
    }

    if (user.accountStatus === "Suspended") {
      return res.status(403).json({
        error: "Your volunteer account is currently suspended. Please contact the administrator."
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email address or password." });
    }

    req.session.user = {
      id: user.id,
      role: "volunteer",
      fullName: user.fullName,
      email: user.email
    };

    res.json({
      message: "Login successful! Redirecting to Volunteer Dashboard...",
      volunteer: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        aadhaarVerified: Boolean(user.aadhaarVerified),
        approvalStatus: user.approvalStatus
      }
    });
  } catch (err) {
    console.error("Volunteer login error:", err);
    res.status(500).json({ error: "Login failed." });
  }
});

// Simple forgot-password info helper for college project
router.post("/forgot-password", (req, res) => {
  const { email } = req.body;
  if (!email || !email.trim()) {
    return res.status(400).json({ error: "Please enter your registered email address." });
  }
  const users = readJson("users.json");
  const found = users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  res.json({
    message: found
      ? "Password reset request noted for your account. Please contact the project admin for a local reset."
      : "If an account exists for that email, contact the project admin for assistance."
  });
});

// Logout
router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ message: "Logged out successfully." });
  });
});

// Get volunteer profile, statuses & applications
router.get("/dashboard-data", requireLogin, requireVolunteer, (req, res) => {
  const users = readJson("users.json");
  const volunteer = users.find((u) => u.id === req.session.user.id);
  if (!volunteer) {
    return res.status(404).json({ error: "Volunteer profile not found." });
  }

  const { passwordHash, ...safeProfile } = volunteer;
  const homes = readJson("oldAgeHomes.json");
  const activities = readJson("activities.json");
  const allApplications = readJson("applications.json");

  const myApplications = allApplications
    .filter((app) => app.volunteerId === volunteer.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const completedActivities = myApplications.filter((app) => app.status === "Completed");

  res.json({
    profile: safeProfile,
    homes,
    activities,
    applications: myApplications,
    completedActivities
  });
});

// Submit a new volunteering application (only verified + admin-approved volunteers)
router.post("/applications", requireLogin, requireApprovedVolunteer, (req, res) => {
  const { homeId, activityIds, preferredDate, preferredTime, notes } = req.body;

  if (!homeId || !Array.isArray(activityIds) || activityIds.length === 0 || !preferredDate || !preferredTime) {
    return res.status(400).json({
      error: "Please select an old-age home, at least one activity, preferred date, and preferred time."
    });
  }

  const homes = readJson("oldAgeHomes.json");
  const home = homes.find((h) => h.id === homeId);
  if (!home) {
    return res.status(404).json({ error: "Selected old-age home was not found." });
  }

  const activities = readJson("activities.json");
  const selectedActivities = activities
    .filter((a) => activityIds.includes(a.id))
    .map((a) => a.title);

  if (selectedActivities.length === 0) {
    return res.status(400).json({ error: "Please select valid volunteering activities." });
  }

  const users = readJson("users.json");
  const volunteer = users.find((u) => u.id === req.session.user.id);

  const applications = readJson("applications.json");
  const newApplication = {
    id: "app-" + Date.now(),
    volunteerId: volunteer.id,
    volunteerName: volunteer.fullName,
    volunteerEmail: volunteer.email,
    volunteerMobile: volunteer.mobile,
    homeId: home.id,
    homeName: home.name,
    homeCity: home.city,
    activities: selectedActivities,
    preferredDate,
    preferredTime,
    notes: (notes || "").trim(),
    status: "Pending",
    createdAt: new Date().toISOString()
  };

  applications.push(newApplication);
  writeJson("applications.json", applications);

  res.status(201).json({
    message: "Volunteering application submitted! Status: Pending.",
    application: newApplication
  });
});

// Cancel a Pending application
router.delete("/applications/:id", requireLogin, requireVolunteer, (req, res) => {
  const applications = readJson("applications.json");
  const idx = applications.findIndex(
    (app) => app.id === req.params.id && app.volunteerId === req.session.user.id
  );

  if (idx === -1) {
    return res.status(404).json({ error: "Application not found." });
  }

  if (applications[idx].status !== "Pending") {
    return res.status(400).json({
      error: `Only Pending applications can be canceled. Current status: ${applications[idx].status}.`
    });
  }

  applications.splice(idx, 1);
  writeJson("applications.json", applications);

  res.json({ message: "Pending application canceled successfully." });
});

module.exports = router;