const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');
const authRoutes = require('./routes/auth');

const initDb = async () => {
  try {
    await db.init();
    return true;
  } catch (err) {
    console.error('Error initializing database:', err);
    return false;
  }
};

const startServer = async () => {
  const dbOk = await initDb();
  if (!dbOk) {
    console.error('DB init failed');
    process.exit(1);
  }
  
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.get('/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);

  app.use((err, req, res, next) => {
    console.error('Error:', err.message);
    res.status(500).json({ error: err.message });
  });

  app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  const port = process.env.PORT || 3001;
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`🚀 LNPMS System running on port ${port}`);
    console.log(`🎨 Frontend: http://localhost:${port}`);
    console.log(`🔌 Backend API: http://localhost:${port}/api`);
  });

  process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    server.close(() => {
      console.log('Process terminated');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully');
    server.close(() => {
      console.log('Process terminated');
      process.exit(0);
    });
  });
};

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});