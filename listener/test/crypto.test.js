const test = require("node:test");
const assert = require("node:assert/strict");

const emitterProtocol = require("../../emitter/src/cryptoProtocol");
const listenerProtocol = require("../src/crypto/cryptoProtocol");
const { isValidPayload } = require("../src/validation/validator");

test("encrypt/decrypt roundtrip preserves secret_key validation", () => {
  const passphrase = "test-passphrase";
  const payload = { name: "Alice", origin: "Rome", destination: "Paris" };

  const encrypted = emitterProtocol.buildEncryptedMessage(payload, passphrase);
  const decryptedJson = listenerProtocol.decryptEncryptedMessage(encrypted, passphrase);
  const parsed = JSON.parse(decryptedJson);

  assert.equal(parsed.name, payload.name);
  assert.equal(parsed.origin, payload.origin);
  assert.equal(parsed.destination, payload.destination);

  // Listener validation must pass.
  assert.equal(isValidPayload(parsed), true);
});

test("validator rejects wrong secret_key", () => {
  const message = {
    name: "Alice",
    origin: "Rome",
    destination: "Paris",
    secret_key: "deadbeef",
  };

  assert.equal(isValidPayload(message), false);
});

