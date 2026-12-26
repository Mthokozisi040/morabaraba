const path = require("path");
const http = require("http");
const { parse } = require("url");
const next = require(
  require.resolve("next", { paths: [path.join(__dirname, "frontend")] })
);

const env = require("./backend/src/config/env");
const expressApp = require("./backend/src/app");
const createSocketServer = require("./backend/src/socket/socket");
const {
  testDatabaseConnection,
  closeDatabaseConnection,
  isMockDatabase,
} = require("./backend/src/config/database");

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = Number(process.env.PORT) || 3000;

const frontendApp = next({
  dev,
  dir: path.join(__dirname, "frontend"),
  hostname,
  port,
});

const handleNextRequest = frontendApp.getRequestHandler();

let httpServer;
let io;

async function start() {
  try {
    console.log("[ALIGN IT] Preparing Next.js frontend...");
    await frontendApp.prepare();

    await testDatabaseConnection();
    console.log(
      isMockDatabase
        ? "[DATABASE] Running with in-memory store (DATABASE_URL not set)."
        : "[DATABASE] PostgreSQL connected."
    );

    httpServer = http.createServer((req, res) => {
      const parsedUrl = parse(req.url || "/", true);
      const pathname = parsedUrl.pathname || "/";

      // Route REST API calls to Express backend
      if (pathname === "/api" || pathname.startsWith("/api/")) {
        return expressApp(req, res);
      }

      // Socket.IO attaches its own request listener directly to httpServer
      if (pathname.startsWith("/socket.io")) {
        return;
      }

      // Everything else is handled by Next.js
      return handleNextRequest(req, res, parsedUrl);
    });

    io = createSocketServer(httpServer);
    expressApp.set("io", io);

    httpServer.listen(port, hostname, () => {
      console.log(
        `[ALIGN IT] Unified server ready on http://${hostname}:${port} (${dev ? "dev" : "prod"})`
      );
      if (!env.clerkSecretKey) {
        console.log(
          "[AUTH] CLERK_SECRET_KEY not set — local demo auth mode active."
        );
      }
    });
  } catch (error) {
    console.error("[ALIGN IT] Failed to start unified server:", error);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`\n[ALIGN IT] ${signal} received. Shutting down...`);
  try {
    if (io) io.close();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(() => resolve()));
    }
    await closeDatabaseConnection();
    process.exit(0);
  } catch (error) {
    console.error("[ALIGN IT] Shutdown error:", error);
    process.exit(1);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

start();
