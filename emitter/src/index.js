require('dotenv').config();
const cryptoProtocol = require("./cryptoProtocol");
const { generateRandomPayload } = require("./messageGenerator");
const { createTcpClient } = require("./tcpEmitterClient");

function getEnvInt(name, defaultValue) {
  const raw = process.env[name];
  if (raw === undefined) return defaultValue;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`Invalid integer env var ${name}: ${raw}`);
  return n;
}

function getEnvString(name, defaultValue) {
  const raw = process.env[name];
  if (raw === undefined) return defaultValue;
  if (raw === "") throw new Error(`Empty env var ${name}`);
  return raw;
}

function randomIntInclusive(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function buildBatchMessage(encryptionKeyPassphrase, count) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    const payload = generateRandomPayload(); // { name, origin, destination }
    const encryptedMessage = cryptoProtocol.buildEncryptedMessage(
      payload,
      encryptionKeyPassphrase
    );
    parts.push(encryptedMessage);
  }

  // Pipe-separated encrypted messages.
  // Add a trailing pipe so the listener can safely split even when TCP chunking varies.
  return parts.join("|") + "|";
}

async function main() {
  const listenerHost = getEnvString("LISTENER_HOST", "127.0.0.1");
  const listenerPort = getEnvInt("LISTENER_PORT", 4000);
  const encryptionKeyPassphrase = getEnvString("ENCRYPTION_KEY", "");
  if (!encryptionKeyPassphrase) {
    throw new Error("Missing ENCRYPTION_KEY env var (passphrase for AES key derivation)");
  }

  const emitIntervalMs = getEnvInt("EMIT_INTERVAL_MS", 10_000);
  const minMessages = getEnvInt("MIN_MESSAGES", 49);
  const maxMessages = getEnvInt("MAX_MESSAGES", 499);

  const client = createTcpClient({ host: listenerHost, port: listenerPort });
  client.connect();

  // Simple continuous emitter loop.
  setInterval(() => {
    try {
      const count = randomIntInclusive(minMessages, maxMessages);
      const batchMessage = buildBatchMessage(encryptionKeyPassphrase, count);
      const ok = client.write(batchMessage);
      // eslint-disable-next-line no-console
      if (ok) console.log(`[emitter] sent batch: ${count} messages`);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`[emitter] failed to emit batch: ${err?.message || err}`);
    }
  }, emitIntervalMs);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(`[emitter] fatal: ${err?.message || err}`);
  process.exit(1);
});

