const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

let memoryServer = null;
let supportsTransactions = false;

async function connectDB(uriOverride) {
  const targetUri = uriOverride || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rnt_logistic_b2b';
  const isCloud = Boolean(process.env.VERCEL);
  const allowFallback = !isCloud && process.env.USE_MEMORY_DB_FALLBACK !== 'false';

  if (isCloud && !process.env.MONGODB_URI && !uriOverride) {
    throw new Error('MONGODB_URI environment variable is not configured on Vercel. Add your MongoDB Atlas URI in Vercel Project Settings.');
  }

  try {
    await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: allowFallback ? 2500 : 10000,
    });
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
    await detectTransactionSupport();
    return mongoose.connection;
  } catch (err) {
    if (!allowFallback) {
      console.error('MongoDB connection failed:', err.message);
      throw err;
    }
    console.warn(`Local MongoDB unavailable (${err.message}). Starting embedded MongoMemoryReplSet for local MERN execution...`);
    const { MongoMemoryReplSet } = require('mongodb-memory-server');
    const dbDir = path.join(__dirname, '..', '..', '.data', 'mongodb');
    fs.mkdirSync(dbDir, { recursive: true });
    memoryServer = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
      instanceOpts: [{ dbPath: dbDir }],
    });
    const memUri = memoryServer.getUri('rnt_logistic_b2b');
    await mongoose.connect(memUri);
    supportsTransactions = true;
    console.log(`Embedded MongoDB ReplicaSet connected: ${memUri}`);
    return mongoose.connection;
  }
}

async function detectTransactionSupport() {
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }
}

async function withTransaction(fn) {
  if (!supportsTransactions) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = {
  connectDB,
  disconnectDB,
  withTransaction,
  hasTransactions: () => supportsTransactions,
};
