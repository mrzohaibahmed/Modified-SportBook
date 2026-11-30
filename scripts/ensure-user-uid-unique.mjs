// scripts/ensure-user-uid-unique.mjs
//
// One-off migration: makes users.uid unique in an existing database.
// models/User.js now declares `uid` unique, but MongoDB won't convert the
// old non-unique `uid_1` index on its own (and an index build fails if
// duplicates exist), so run this once per environment:
//
//   npm run db:unique-uid          (reads MONGODB_URI from .env.local)
//
// It changes nothing if duplicate uids exist -- it lists them so they can be
// resolved by hand first.
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is not set (expected in .env.local).");
  process.exit(1);
}

await mongoose.connect(uri);
const users = mongoose.connection.db.collection("users");

try {
  const duplicates = await users
    .aggregate([
      { $group: { _id: "$uid", count: { $sum: 1 }, emails: { $push: "$email" } } },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();

  if (duplicates.length > 0) {
    console.error("Duplicate uids found. Resolve these before the unique index can be created:");
    for (const d of duplicates) {
      console.error(`  uid=${d._id ?? "(missing)"} -> ${d.emails.join(", ")}`);
    }
    process.exitCode = 1;
  } else {
    const indexes = await users.indexes();
    const uidIndex = indexes.find((i) => Object.keys(i.key || {}).length === 1 && i.key.uid === 1);

    if (uidIndex?.unique) {
      console.log("users.uid is already unique. Nothing to do.");
    } else {
      if (uidIndex) {
        await users.dropIndex(uidIndex.name);
        console.log(`Dropped non-unique index ${uidIndex.name}.`);
      }
      await users.createIndex({ uid: 1 }, { unique: true, name: "uid_1" });
      console.log("Created unique index on users.uid.");
    }
  }
} finally {
  await mongoose.disconnect();
}
