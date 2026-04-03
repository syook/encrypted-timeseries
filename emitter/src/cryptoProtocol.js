const crypto = require("crypto");

const IV_BYTE_LENGTH = 16; // aes-256-ctr works with an IV/nonce of 16 bytes
const AES_KEY_BYTE_LENGTH = 32; // 256-bit key

function deriveAesKey(passphrase) {
  // Derive a consistent 32-byte key using sha256(passphrase)
  const key = crypto.createHash("sha256").update(passphrase, "utf8").digest();
  if (key.length !== AES_KEY_BYTE_LENGTH) {
    // Should never happen with sha256, but keep it defensive.
    throw new Error(`Unexpected derived key length: ${key.length}`);
  }
  return key;
}

function computeSecretKey(name, origin, destination) {
  const payloadForHash = { name, origin, destination };
  const json = JSON.stringify(payloadForHash);
  return crypto.createHash("sha256").update(json, "utf8").digest("hex");
}

function encryptPayload(payload, encryptionKeyPassphrase) {
  const key = deriveAesKey(encryptionKeyPassphrase);
  const iv = crypto.randomBytes(IV_BYTE_LENGTH);

  const plaintext = JSON.stringify(payload);
  const cipher = crypto.createCipheriv("aes-256-ctr", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);

  // Message format: ivHex:ciphertextBase64
  return `${iv.toString("hex")}:${ciphertext.toString("base64")}`;
}

function buildEncryptedMessage({ name, origin, destination }, encryptionKeyPassphrase) {
  const secret_key = computeSecretKey(name, origin, destination);
  const payload = { name, origin, destination, secret_key };
  return encryptPayload(payload, encryptionKeyPassphrase);
}

module.exports = {
  buildEncryptedMessage,
  computeSecretKey,
};

