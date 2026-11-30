// tests/setup.js
//
// Starts one shared in-memory MongoDB for the whole test run (all files
// share a single worker process, see vitest.config.js) and points the
// app's own lib/mongodb.js at it via MONGODB_URI, so route handlers and
// models connect exactly the way they do in production -- nothing about
// the app's DB code is mocked, only the backing database is swapped for a
// real, ephemeral one. Collections are wiped between tests so each test
// starts from a clean slate.
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { beforeAll, afterEach } from "vitest";
import { connectToDatabase } from "@/lib/mongodb";
import { __setStripeClientForTests } from "@/lib/stripe";
import { __resetRateLimitsForTests } from "@/lib/rate-limit";

// Fake but well-formed-looking values so any code path that merely checks
// "is this configured" (without making a real network call) behaves as it
// would in production. Individual tests override these with vi.stubEnv
// where they need to exercise a specific value.
process.env.STRIPE_SECRET_KEY ||= "sk_test_fake_for_tests";
process.env.STRIPE_WEBHOOK_SECRET ||= "whsec_fake_for_tests";
process.env.CRON_SECRET ||= "test-cron-secret";
process.env.FIREBASE_PROJECT_ID ||= "test-project";
process.env.FIREBASE_CLIENT_EMAIL ||= "test@test-project.iam.gserviceaccount.com";
process.env.FIREBASE_PRIVATE_KEY ||= "-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n";

beforeAll(async () => {
  if (!global.__MONGOD__) {
    global.__MONGOD__ = await MongoMemoryServer.create();
    process.env.MONGODB_URI = global.__MONGOD__.getUri();

    // Stop the in-memory instance when the test process ends. Without this,
    // every `npm test` run leaves its mongod running and its temp data
    // directory on disk; enough of those accumulating (e.g. across repeated
    // runs in one session) can make new instances fail to start at all.
    process.once("beforeExit", async () => {
      try {
        await mongoose.disconnect();
        await global.__MONGOD__?.stop();
      } catch {
        // best-effort cleanup
      }
    });
  }
  // Connect eagerly via the app's own connectToDatabase(), the same
  // function every route handler calls -- tests that talk to models
  // directly (not through a route handler) would otherwise never trigger a
  // connection at all and Mongoose would buffer their operations until
  // they time out.
  await connectToDatabase();
}, 60000);

afterEach(async () => {
  // Tests that need Stripe inject a fake client; never let it leak.
  __setStripeClientForTests(undefined);
  __resetRateLimitsForTests();
  if (mongoose.connection.readyState === 1) {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  }
});
