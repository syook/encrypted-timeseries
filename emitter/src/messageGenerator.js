const { names, cities } = require("../../data.json");

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function generateRandomPayload() {
  // Hashing and validation rely on JSON.stringify() of the payload fields
  // in a consistent key order, so keep construction stable.
  const name = pickRandom(names);
  const origin = pickRandom(cities);
  const destination = pickRandom(cities);
  return { name, origin, destination };
}

module.exports = { generateRandomPayload };

