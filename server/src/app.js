// Builds the Express application (no network listening here, so tests can import it).
const path = require("path");
const fs = require("fs");
const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const config = require("./config");
const { loadUser, checkOrigin } = require("./middleware/auth");
const { notFound, errorHandler } = require("./middleware/errors");
const { CATEGORIES, SEMESTERS, ROLES, PROJECT_STATUSES, REPORT_REASONS } = require("./lib/constants");

function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);

  // Security headers incl. a strict Content-Security-Policy. upgrade-insecure-requests is turned
  // off so the production build also works on http://localhost; the hosts add HTTPS.
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use(express.json({ limit: "20kb" }));
  app.use(cookieParser());
  app.use("/api", checkOrigin, loadUser);
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  app.get("/api/health", (req, res) => res.json({ ok: true }));
  app.get("/api/meta", (req, res) => res.json({ data: { categories: CATEGORIES, semesters: SEMESTERS, roles: ROLES, statuses: PROJECT_STATUSES, reportReasons: REPORT_REASONS } }));
  app.use("/api/auth", require("./routes/auth"));
  app.use("/api/projects", require("./routes/projects"));
  app.use("/api/reviews", require("./routes/reviews"));
  app.use("/api/stats", require("./routes/stats"));
  app.use("/api/users", require("./routes/users"));
  app.use("/api/moderation", require("./routes/moderation"));
  app.use("/api/invitations", require("./routes/invitations"));
  app.use("/api/profiles", require("./routes/profiles"));
  app.use("/api/shortlist", require("./routes/shortlist"));
  app.use("/api", notFound);

  // Production: serve the built React app from client/dist on the same origin.
  const dist = path.join(__dirname, "..", "..", "client", "dist");
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: "1h" }));
    app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, "index.html")));
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
