// Usage: npm run seed            (loads demo data into an empty database)
//        npm run seed -- --reset (wipes users, projects and reviews first)
const mongoose = require("mongoose");
const config = require("../src/config");
const { seedDatabase } = require("./seed-data");

(async () => {
  try {
    await mongoose.connect(config.mongoUri);
    await seedDatabase({ reset: process.argv.includes("--reset") });
  } catch (err) {
    console.error("Seeding failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
