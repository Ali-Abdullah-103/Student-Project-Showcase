// Entry point: connect to MongoDB, then start the HTTP server.
const mongoose = require("mongoose");
const config = require("./config");
const { createApp } = require("./app");

async function start(mongoUri = config.mongoUri, port = config.port, host = config.host) {
  await mongoose.connect(mongoUri);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init())); // build unique indexes
  const app = createApp();
  return new Promise((resolve) => {
    const onReady = () => {
      console.log(`API listening on ${host ? `[${host}]` : "localhost"}:${port}`);
      resolve(server);
    };
    const server = host ? app.listen(port, host, onReady) : app.listen(port, onReady);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error("Could not start the server:", err.message);
    process.exit(1);
  });
}

module.exports = { start };
