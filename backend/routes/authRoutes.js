const express = require("express");
const bcrypt = require("bcryptjs");
const { readJson, writeJson } = require("../utils/jsonStore");

const router = express.Router();

const DUMMY_TEST_OTP = "123456";

// Simulated Aadhaar OTP request (format validation only; no UIDAI call)
router.post("/aadhaar/send-otp", (req, res) => {
  const { aadhaarNumber, email } = req.body;
  const cleaned = String(aadhaarNumber || "").replace(/\s+/g, "");

  if (!/^\d{12}$/.test(cleaned)) {
    return res.status(400).json({
      error: "Invalid format. Please enter a 12-digit test number (digits only)."
    });
  }

  // Store temporary session simulation state (never store full ID in JSON)
  req.session.pendingAadhaarSim = {
    last4: cleaned.slice(-4),
    email: (email || "").trim().toLowerCase(),
    otpSentAt: Date.now()
  };

  res.json({
    message: "Simulated OTP sent for college project testing.",
    simulationNote: "This is a simulated verification system (not connected to UIDAI).",
    demoOtpHint: "Use dummy test OTP: 123456"
  });
});

// Simulated Aadhaar OTP verification
router.post("/aadhaar/verify-otp", (req, res) => {
  const { otp, email } = req.body;
  const sim = req.session.pendingAadhaarSim;

  if (!sim) {
    return res.status(400).json({
      error: "Please enter a 12-digit test number and request the simulated OTP first."
    });
  }

  if (String(otp || "").trim() !== DUMMY_TEST_OTP) {
    return res.status(400).json({
      error: "Invalid dummy OTP. For simulation testing, enter 123456."
    });
  }

  const referenceId = "SIM-REF-" + Date.now().toString().slice(-6) + "-" + sim.last4;
  const targetEmail = (email || sim.email || "").trim().toLowerCase();

  const verifications = readJson("verification.json");
  const record = {
    id: "ver-" + Date.now(),
    referenceId,
    maskedIdentifier: "XXXX-XXXX-" + sim.last4,
    email: targetEmail || null,
    status: "Verified",
    simulationMode: true,
    verifiedAt: new Date().toISOString()
  };

  verifications.push(record);
  writeJson("verification.json", verifications);

  // If user already registered, update their verification status in users.json too
  if (targetEmail) {
    const users = readJson("users.json");
    const userIndex = users.findIndex((u) => u.email.toLowerCase() === targetEmail);
    if (userIndex !== -1) {
      users[userIndex].aadhaarVerified = true;
      users[userIndex].verificationReferenceId = referenceId;
      writeJson("users.json", users);
    }
  }

  req.session.simulatedVerification = {
    verified: true,
    referenceId,
    maskedIdentifier: record.maskedIdentifier
  };
  delete req.session.pendingAadhaarSim;

  res.json({
    verified: true,
    message: "Aadhaar Verification Successful",
    referenceId,
    maskedIdentifier: record.maskedIdentifier
  });
});

// Volunteer registration
router.post("/register", async (req, res) => {
  try {
    const {
      fullName,
      dob,
      age,
      gender,
      email,
      mobile,
      password,
      confirmPassword,
      address,
      city,
      state,
      emergencyContact,
      purpose,
      aadhaarVerifiedFlag
    } = req.body;

    if (
      !fullName ||
      !dob ||
      !age ||
      !gender ||
      !email ||
      !mobile ||
      !password ||
      !confirmPassword ||
      !address ||
      !city ||
      !state ||
      !emergencyContact ||
      !purpose
    ) {
      return res.status(400).json({ error: "All registration fields are required." });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({ error: "Please provide a valid email address." });
    }

    const numericAge = Number(age);
    if (!Number.isFinite(numericAge) || numericAge < 16 || numericAge > 100) {
      return res.status(400).json({ error: "Please enter a valid volunteer age (16 to 100)." });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters long." });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ error: "Password and Confirm Password do not match." });
    }

    const users = readJson("users.json");
    const normalizedEmail = email.trim().toLowerCase();
    const exists = users.some((u) => u.email.toLowerCase() === normalizedEmail);
    if (exists) {
      return res.status(409).json({ error: "An account with this email address already exists." });
    }

    const sessionVer = req.session.simulatedVerification;
    const isVerified = Boolean(sessionVer && sessionVer.verified) || Boolean(aadhaarVerifiedFlag);

    if (!isVerified) {
      return res.status(400).json({
        error: "Simulated Aadhaar verification is required before completing registration."
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = {
      id: "vol-" + Date.now(),
      role: "volunteer",
      fullName: fullName.trim(),
      dob,
      age: numericAge,
      gender,
      email: normalizedEmail,
      mobile: mobile.trim(),
      passwordHash,
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      emergencyContact: emergencyContact.trim(),
      purpose: purpose.trim(),
      aadhaarVerified: true,
      verificationReferenceId: sessionVer ? sessionVer.referenceId : "SIM-VERIFIED",
      approvalStatus: "Pending",
      accountStatus: "Active",
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    writeJson("users.json", users);

    // Link email to verification record if present
    if (sessionVer && sessionVer.referenceId) {
      const verifications = readJson("verification.json");
      const vIdx = verifications.findIndex((v) => v.referenceId === sessionVer.referenceId);
      if (vIdx !== -1 && !verifications[vIdx].email) {
        verifications[vIdx].email = normalizedEmail;
        writeJson("verification.json", verifications);
      }
      delete req.session.simulatedVerification;
    }

    res.status(201).json({
      message: "Registration successful! Your account is awaiting admin approval.",
      volunteerId: newUser.id,
      verificationReferenceId: newUser.verificationReferenceId
    });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Failed to register volunteer." });
  }
});

module.exports = router;