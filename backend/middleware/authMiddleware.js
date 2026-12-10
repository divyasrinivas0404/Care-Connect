const { readJson } = require("../utils/jsonStore");

function requireLogin(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: "Please log in to continue." });
  }
  next();
}

function requireVolunteer(req, res, next) {
  if (!req.session || !req.session.user || req.session.user.role !== "volunteer") {
    return res.status(403).json({ error: "Volunteer access required." });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session || !req.session.user || req.session.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

function requireApprovedVolunteer(req, res, next) {
  if (!req.session || !req.session.user || req.session.user.role !== "volunteer") {
    return res.status(403).json({ error: "Volunteer access required." });
  }

  const users = readJson("users.json");
  const currentUser = users.find((u) => u.id === req.session.user.id);

  if (!currentUser) {
    return res.status(404).json({ error: "Volunteer account not found." });
  }

  if (!currentUser.aadhaarVerified) {
    return res.status(403).json({
      error: "Please complete simulated Aadhaar verification before applying for activities."
    });
  }

  if (currentUser.approvalStatus !== "Approved") {
    return res.status(403).json({
      error: `Your account status is currently "${currentUser.approvalStatus}". Only admin-approved volunteers can apply for activities.`
    });
  }

  next();
}

module.exports = {
  requireLogin,
  requireVolunteer,
  requireAdmin,
  requireApprovedVolunteer
};