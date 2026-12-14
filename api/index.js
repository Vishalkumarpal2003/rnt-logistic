const mongoose = require('mongoose');
const app = require('../server/src/app');
const { connectDB } = require('../server/src/config/db');
const { ensureSeeded } = require('../server/src/seed/seedData');

let initPromise = null;

async function ensureReady() {
  if (mongoose.connection.readyState === 1) return;
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      await ensureSeeded();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

module.exports = async function handler(req, res) {
  // Allow /api/health without requiring database connection
  if (req.url && req.url.startsWith('/api/health')) {
    return app(req, res);
  }
  try {
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('[Vercel API Init Error]', err.message);
    return res.status(503).json({
      success: false,
      message: err.message || 'Database connection unavailable',
    });
  }
};
