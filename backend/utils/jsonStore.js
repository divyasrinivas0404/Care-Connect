const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");

const DATA_DIR = path.join(__dirname, "..", "..", "data");

function getFilePath(fileName) {
  return path.join(DATA_DIR, fileName);
}

function readJson(fileName) {
  const filePath = getFilePath(fileName);
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, "[]", "utf8");
      return [];
    }
    const raw = fs.readFileSync(filePath, "utf8").trim();
    if (!raw) {
      return [];
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error reading ${fileName}:`, err.message);
    return [];
  }
}

function writeJson(fileName, data) {
  const filePath = getFilePath(fileName);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function seedInitialDataIfEmpty() {
  const admins = readJson("admins.json");
  if (admins.length === 0) {
    const defaultAdmins = [
      {
        id: "admin-1",
        username: "admin",
        name: "CareConnect Coordinator",
        passwordHash: bcrypt.hashSync("Admin@123", 10),
        role: "admin",
        createdAt: new Date().toISOString()
      }
    ];
    writeJson("admins.json", defaultAdmins);
  }

  const homes = readJson("oldAgeHomes.json");
  if (homes.length === 0) {
    const sampleHomes = [
      {
        id: "home-101",
        isSample: true,
        name: "Shanti Niketan Senior Care (Sample)",
        image: "/images/sample-home-1.svg",
        address: "14 Green Park Lane, Sector 5",
        city: "Pune",
        state: "Maharashtra",
        contact: "+91-98200-11001",
        email: "contact@shantiniketan-sample.org",
        residentsCount: 42,
        facilities: ["24x7 Nursing Care", "Garden Courtyard", "Library Room", "Physiotherapy"],
        description: "Fictional sample old-age home created for college project demonstration.",
        website: "https://example.org/shanti-niketan-sample"
      },
      {
        id: "home-102",
        isSample: true,
        name: "Anand Vatika Elder Home (Sample)",
        image: "/images/sample-home-2.svg",
        address: "88 Blossom Road, Indiranagar",
        city: "Bengaluru",
        state: "Karnataka",
        contact: "+91-98200-11002",
        email: "info@anandvatika-sample.org",
        residentsCount: 30,
        facilities: ["Dining Hall", "Yoga & Meditation Space", "Medical Checkup Room"],
        description: "Fictional sample old-age home created for college project demonstration.",
        website: ""
      },
      {
        id: "home-103",
        isSample: true,
        name: "Vatsalya Golden Nest (Sample)",
        image: "/images/sample-home-3.svg",
        address: "29 Lotus Avenue, Civil Lines",
        city: "Jaipur",
        state: "Rajasthan",
        contact: "+91-98200-11003",
        email: "hello@vatsalya-sample.org",
        residentsCount: 55,
        facilities: ["Wheelchair Access", "Recreation Hall", "Nutritious Kitchen"],
        description: "Fictional sample old-age home created for college project demonstration.",
        website: "https://example.org/vatsalya-sample"
      }
    ];
    writeJson("oldAgeHomes.json", sampleHomes);
  }

  const activities = readJson("activities.json");
  if (activities.length === 0) {
    const defaultActivities = [
      { id: "act-1", title: "Spending time with elderly people", description: "Friendly conversation, companionship, and listening to life stories." },
      { id: "act-2", title: "Reading books and newspapers", description: "Reading daily newspapers, storybooks, and magazines aloud." },
      { id: "act-3", title: "Organizing entertainment activities", description: "Music sessions, light indoor games, and group storytelling." },
      { id: "act-4", title: "Teaching basic skills", description: "Helping seniors with smartphone basics, video calls, or simple crafts." },
      { id: "act-5", title: "Helping with daily activities", description: "Assisting with gentle walks, dining setup, or organizing personal items." },
      { id: "act-6", title: "Celebrating birthdays and festivals", description: "Hosting warm festival gatherings and senior birthday celebrations." },
      { id: "act-7", title: "Health awareness programmes", description: "Sharing easy-to-follow wellness, hydration, and routine reminders." },
      { id: "act-8", title: "General assistance", description: "Supporting staff and residents with day-to-day event coordination." }
    ];
    writeJson("activities.json", defaultActivities);
  }
}

module.exports = {
  readJson,
  writeJson,
  seedInitialDataIfEmpty
};