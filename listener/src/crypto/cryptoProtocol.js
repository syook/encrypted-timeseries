const crypto = require("crypto");

const IV_BYTE_LENGTH = 16;
const AES_KEY_BYTE_LENGTH = 32;

function deriveAesKey(passphrase) {
  const key = crypto.createHash("sha256").update(passphrase, "utf8").digest();
  if (key.length !== AES_KEY_BYTE_LENGTH) {
    throw new Error(`Unexpected derived key length: ${key.length}`);
  }
  return key;
}

function computeSecretKey(name, origin, destination) {
  const payloadForHash = { name, origin, destination };
  const json = JSON.stringify(payloadForHash);
  return crypto.createHash("sha256").update(json, "utf8").digest("hex");
}

function decryptEncryptedMessage(encryptedMessage, encryptionKeyPassphrase) {
  // Message format: ivHex:ciphertextBase64
  const split = encryptedMessage.split(":");
  if (split.length !== 2) {
    throw new Error("Invalid encrypted message format (expected ivHex:ciphertextBase64)");
  }

  const [ivHex, ciphertextBase64] = split;
  const iv = Buffer.from(ivHex, "hex");
  if (iv.length !== IV_BYTE_LENGTH) {
    throw new Error(`Invalid IV length: ${iv.length}`);
  }

  const ciphertext = Buffer.from(ciphertextBase64, "base64");
  const key = deriveAesKey(encryptionKeyPassphrase);
  const decipher = crypto.createDecipheriv("aes-256-ctr", key, iv);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");

  return plaintext;
}

module.exports = {
  computeSecretKey,
  decryptEncryptedMessage,
};

