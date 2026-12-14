require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');
const { ensureSeeded } = require('./seed/seedData');

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  await ensureSeeded();

  const server = app.listen(PORT, () => {
    console.log(`RNT Logistic B2B Backend running on http://localhost:${PORT}`);
  });

  process.on('SIGINT', () => {
    server.close(() => process.exit(0));
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
