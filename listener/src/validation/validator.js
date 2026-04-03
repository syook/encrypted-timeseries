const { computeSecretKey } = require("../crypto/cryptoProtocol");

function isValidPayload(message) {
  if (!message || typeof message !== "object") return false;
  const { name, origin, destination, secret_key } = message;
  if (
    typeof name !== "string" ||
    typeof origin !== "string" ||
    typeof destination !== "string" ||
    typeof secret_key !== "string"
  ) {
    return false;
  }

  const recomputed = computeSecretKey(name, origin, destination);
  return recomputed === secret_key;
}

module.exports = { isValidPayload };

