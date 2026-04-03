const { MongoClient } = require("mongodb");

function truncateToMinute(date) {
  const ms = date.getTime();
  const minuteMs = 60_000;
  const truncated = Math.floor(ms / minuteMs) * minuteMs;
  return new Date(truncated);
}

async function createMongoStore({
  mongodbUri,
  dbName,
  collectionName,
}) {
  const client = new MongoClient(mongodbUri);
  await client.connect();

  const db = client.db(dbName);
  const collection = db.collection(collectionName);

  await collection.createIndex({ minute: 1 });

  return {
    async upsertRecordsForMinute(minuteDate, records) {
      // Ensure one document per minute with $push updates.
      await collection.updateOne(
        { minute: minuteDate },
        { $push: { records: { $each: records } } },
        { upsert: true }
      );
    },
    async close() {
      await client.close();
    },
  };
}

module.exports = {
  createMongoStore,
  truncateToMinute,
};

