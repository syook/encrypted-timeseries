require('dotenv').config();

function getEnvString(name, defaultValue) {
  const raw = process.env[name];
  if (raw === undefined) return defaultValue;
  if (raw === "") throw new Error(`Empty env var ${name}`);
  return raw;
}

function getEnvInt(name, defaultValue) {
  const raw = process.env[name];
  if (raw === undefined) return defaultValue;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`Invalid integer env var ${name}: ${raw}`);
  return n;
}

function getEnvNumber(name, defaultValue) {
  const raw = process.env[name];
  if (raw === undefined) return defaultValue;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`Invalid number env var ${name}: ${raw}`);
  return n;
}

module.exports = {
  getEnvString,
  getEnvInt,
  getEnvNumber,
};

