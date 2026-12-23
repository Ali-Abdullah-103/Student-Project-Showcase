// Zero-install demo: starts a temporary in-memory MongoDB, seeds it and runs the API.
// Data is lost when you stop the process. For persistent data use `npm run seed` + `npm run dev`
// with MONGODB_URI pointing at a real MongoDB server or Atlas.
const { MongoMemoryServer } = require("mongodb-memory-server");
const mongoose = require("mongoose");
const config = require("../src/config");
const { start } = require("../src/server");
const { seedDatabase } = require("./seed-data");

(async () => {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri("student_showcase");
  console.log(`In-memory MongoDB running at ${uri}`);
  const server = await start(uri, config.port);
  await seedDatabase();
  console.log("Demo logins: admin@example.edu / Admin#2026 · moderator@example.edu / Moderate#2026 · reviewer@example.edu / Review#2026 · hamza@example.edu / Student#2026");

  const stop = async () => {
    server.close();
    await mongoose.disconnect();
    await mongod.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
