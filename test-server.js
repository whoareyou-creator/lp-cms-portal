const express = require('express');
const cors = require('cors');
const db = require('./backend/db');
const authRoutes = require('./backend/routes/auth');

const app = express();

app.use(cors());
app.use(express.json());

const initDb = async () => {
  try {
    await db.init();
    console.log('DB initialized');
  } catch (err) {
    console.error('DB init error:', err);
  }
};

initDb().then(() => {
  app.use('/api/auth', authRoutes);

  app.listen(3001, () => {
    console.log('Test server running on port 3001');
  });
});