const express = require("express");
const http = require("http");
const net = require("net");

const { createSocketIoServer } = require("./realtime/socketIoServer");
const { createMongoStore } = require("./db/mongoStore");
const { MinuteBucketBatcher } = require("./stream/minuteBucketBatcher");
const { createTcpStreamTokenizer } = require("./transport/tcpStreamTokenizer");
const { decryptEncryptedMessage } = require("./crypto/cryptoProtocol");
const { isValidPayload } = require("./validation/validator");
const { getEnvString, getEnvInt } = require("./config");

function formatSuccessRate(valid, total) {
  if (total <= 0) return 0;
  const pct = (valid / total) * 100;
  return Number(pct.toFixed(2));
}

async function main() {
  const tcpHost = getEnvString("LISTENER_TCP_HOST", "0.0.0.0");
  const tcpPort = getEnvInt("LISTENER_TCP_PORT", 4000);

  const socketIoPort = getEnvInt("LISTENER_SOCKET_PORT", 3001);
  const corsOrigin = process.env.CORS_ORIGIN || "*";

  const encryptionKeyPassphrase = getEnvString("ENCRYPTION_KEY", "");
  if (!encryptionKeyPassphrase) {
    throw new Error("Missing ENCRYPTION_KEY env var (AES key derivation passphrase)");
  }

  const mongodbUri = getEnvString("MONGODB_URI", "mongodb://localhost:27017");
  const mongodbDbName = getEnvString("MONGODB_DB", "encrypted_timeseries");
  const mongodbCollectionName = getEnvString(
    "MONGODB_COLLECTION",
    "encrypted_minute_records"
  );

  const mongoStore = await createMongoStore({
    mongodbUri,
    dbName: mongodbDbName,
    collectionName: mongodbCollectionName,
  });

  const app = express();
  const httpServer = http.createServer(app);
  const io = createSocketIoServer(httpServer, { corsOrigin });

  httpServer.listen(socketIoPort, () => {
    // eslint-disable-next-line no-console
    console.log(`[listener] Socket.IO listening on port ${socketIoPort}`);
  });

  // Counters for success rate
  let totalTokens = 0;
  let validTokens = 0;

  const statsIntervalMs = getEnvInt("STATS_INTERVAL_MS", 1_000);
  const statsTimer = setInterval(() => {
    const successRate = formatSuccessRate(validTokens, totalTokens);
    io.emit("stats", {
      successRate,
      totalTokens,
      validTokens,
    });
  }, statsIntervalMs);

  const batcher = new MinuteBucketBatcher({
    mongoStore,
    flushIntervalMs: getEnvInt("BATCH_FLUSH_INTERVAL_MS", 2_000),
    statsEmitter: () => {
      const successRate = formatSuccessRate(validTokens, totalTokens);
      io.emit("stats", {
        successRate,
        totalTokens,
        validTokens,
      });
    },
  });

  batcher.start();

  const tcpServer = net.createServer((socket) => {
    // eslint-disable-next-line no-console
    console.log("[listener] emitter connected via TCP");

    createTcpStreamTokenizer(socket, (token) => {
      const receivedAt = new Date();
      totalTokens += 1;

      // Token may include whitespace/newlines due to TCP chunking.
      const trimmedToken = typeof token === "string" ? token.trim() : "";
      if (!trimmedToken) return;

      try {
        const plaintextJson = decryptEncryptedMessage(
          trimmedToken,
          encryptionKeyPassphrase
        );
        const parsed = JSON.parse(plaintextJson);

        if (!isValidPayload(parsed)) {
          // eslint-disable-next-line no-console
          console.error(
            "[listener] Invalid secret_key; discarding message (hash mismatch)"
          );
          return;
        }

        const { name, origin, destination } = parsed;
        const record = { name, origin, destination, timestamp: receivedAt };
        validTokens += 1;

        batcher.addValidatedRecord(record);
        io.emit("record", record);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(
          `[listener] Failed to decrypt/parse/validate token: ${err?.message || err}`
        );
      }
    });

    socket.on("close", () => {
      // eslint-disable-next-line no-console
      console.log("[listener] emitter disconnected");
    });
  });

  tcpServer.on("error", (err) => {
    // eslint-disable-next-line no-console
    console.error(`[listener] TCP server error: ${err?.message || err}`);
  });

  tcpServer.listen(tcpPort, tcpHost, () => {
    // eslint-disable-next-line no-console
    console.log(`[listener] TCP server listening on ${tcpHost}:${tcpPort}`);
  });

  const shutdown = async () => {
    // eslint-disable-next-line no-console
    console.log("[listener] shutting down...");
    clearInterval(statsTimer);
    batcher.stop();
    try {
      await batcher.flushAll();
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`[listener] flushAll failed: ${err?.message || err}`);
    }
    try {
      await mongoStore.close();
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`[listener] mongo close failed: ${err?.message || err}`);
    }
    httpServer.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(`[listener] fatal: ${err?.message || err}`);
  process.exit(1);
});

