const express = require("express");
const session = require("express-session");
const path = require("path");
const { seedInitialDataIfEmpty } = require("./backend/utils/jsonStore");
const publicRoutes = require("./backend/routes/publicRoutes");
const authRoutes = require("./backend/routes/authRoutes");
const volunteerRoutes = require("./backend/routes/volunteerRoutes");
const adminRoutes = require("./backend/routes/adminRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

seedInitialDataIfEmpty();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: "careconnect-college-project-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 2
    }
  })
);

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "CareConnect Express server is running on port " + PORT
  });
});

app.use("/api/public", publicRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/volunteer", volunteerRoutes);
app.use("/api/admin", adminRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "API route not found" });
});

app.use((err, req, res, next) => {
  console.error("Server Error:", err.message);
  res.status(500).json({ error: err.message || "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`CareConnect server running at http://localhost:${PORT}`);
});