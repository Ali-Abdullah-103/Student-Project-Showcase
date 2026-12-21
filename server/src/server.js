// Entry point: connect to MongoDB, then start the HTTP server.
const mongoose = require("mongoose");
const config = require("./config");
const { createApp } = require("./app");

async function start(mongoUri = config.mongoUri, port = config.port) {
  await mongoose.connect(mongoUri);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init())); // build unique indexes
  const app = createApp();
  return new Promise((resolve) => {
    const server = app.listen(port, () => {
      console.log(`API listening on http://localhost:${port}`);
      resolve(server);
    });
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error("Could not start the server:", err.message);
    process.exit(1);
  });
}

module.exports = { start };
