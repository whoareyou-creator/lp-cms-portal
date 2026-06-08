const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
require('dotenv').config();

// Validate critical environment variables
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('ERROR: JWT_SECRET must be set and at least 32 characters long');
  process.exit(1);
}

const db = require('./db');
const authRoutes = require('./routes/auth');
const countiesRoutes = require('./routes/counties');
const casesRoutes = require('./routes/cases');
const usersRoutes = require('./routes/users');
const analyticsRoutes = require('./routes/analytics');
const analyticsEnhancedRoutes = require('./routes/analytics-enhanced');
const criminalRecordsRoutes = require('./routes/criminal-records');
const multiLanguageRoutes = require('./routes/multi-language');
const offlineSyncRoutes = require('./routes/offline-sync');
const caseNotesRoutes = require('./routes/case-notes');
const caseClosureRoutes = require('./routes/case-closure');
const caseAssignmentsRoutes = require('./routes/case-assignments');
const auditLogsRoutes = require('./routes/audit-logs');

const { authMiddleware, adminOnly } = require('./middleware/auth');
const notificationSystem = require('./notifications/system');
const { cacheMiddleware, invalidateCacheOnWrite, CACHE_DURATIONS } = require('./middleware/cache');
const { 
  requestTiming, 
  optimizeHeaders, 
  limitRequestSize, 
  limitQueryResults, 
  setConnectionTimeout, 
  bufferResponse,
  deduplicateRequests,
  monitorMemory
} = require('./middleware/performance');

// Initialize database
const initDb = async () => {
  try {
    await db.init();
    const engine = db.dbEngine();

    if (engine === 'memory') {
      console.log('Memory DB engine in use; skipping schema file initialization');
      return;
    }

    const dbPath = path.join(__dirname, 'police_cases.db');
    const dbExists = fs.existsSync(dbPath);
    if (dbExists) {
      console.log('Database already exists, skipping initialization');
      return;
    }

    const sql = fs.readFileSync(path.join(__dirname, 'sql', 'init.sql'), 'utf8');
    const statements = sql.split(';').filter(stmt => stmt.trim());
    for (const stmt of statements) {
      await db.exec(stmt);
    }

    console.log('Database initialized successfully');
  } catch (err) {
    console.error('Error initializing database:', err);
    process.exit(1); // Exit if DB init fails
  }
};

// Start server after DB initialization
const startServer = async () => {
  await initDb();
  
  const app = express();

  // Minimal middleware for biometric testing
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Debug middleware to log all requests
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });

  // Serve static files from React build folder
  const frontendBuildPath = path.join(__dirname, '..', 'frontend', 'build');
  const frontendPublicPath = path.join(__dirname, '..', 'frontend', 'public');
  
  app.use(express.static(frontendBuildPath));
  app.use(express.static(frontendPublicPath));

  // Handle React routing - serve index.html for all non-API routes
  app.get('/', (req, res) => {
    res.sendFile(path.join(frontendBuildPath, 'index.html'));
  });

  // Health check endpoint
  app.get('/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/counties', countiesRoutes);
  app.use('/api/cases', authMiddleware, casesRoutes);
  app.use('/api/users', authMiddleware, adminOnly, usersRoutes);
  app.use('/api/analytics', authMiddleware, analyticsRoutes);
  app.use('/api/analytics-v2', authMiddleware, analyticsEnhancedRoutes);
  app.use('/api/criminal-records', authMiddleware, criminalRecordsRoutes);
  app.use('/api/case-assignments', authMiddleware, caseAssignmentsRoutes);
  app.use('/api/audit-logs', authMiddleware, adminOnly, auditLogsRoutes);
  app.use('/api/multi-language', multiLanguageRoutes);
  app.use('/api/offline-sync', authMiddleware, offlineSyncRoutes);
  app.use('/api/case-notes', authMiddleware, caseNotesRoutes);
  app.use('/api/case-closure', authMiddleware, caseClosureRoutes);

  // Serve React app for all non-API routes to support client-side routing
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(frontendBuildPath, 'index.html'));
  });

  // Comprehensive error handling middleware
  app.use((err, req, res, next) => {
    console.error('Error:', {
      message: err.message,
      stack: err.stack,
      url: req.originalUrl,
      method: req.method,
    });

    // Default error response
    let statusCode = err.statusCode || err.status || 500;
    let errorMessage = err.message || 'Internal server error';

    // Handle specific error types
    if (err.name === 'SyntaxError') {
      statusCode = 400;
      errorMessage = 'Invalid JSON in request body';
    } else if (err.name === 'ValidationError') {
      statusCode = 400;
      errorMessage = 'Validation error: ' + err.message;
    } else if (err.name === 'CastError') {
      statusCode = 400;
      errorMessage = 'Invalid parameter format';
    } else if (err.code === 'ENOTFOUND') {
      statusCode = 503;
      errorMessage = 'Database connection error';
    }

    res.status(statusCode).json({
      error: errorMessage,
      ...(process.env.NODE_ENV === 'development' && { details: err.stack })
    });
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  const port = process.env.PORT || 3001;
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`🚀 LNPMS System running on port ${port}`);
    console.log(`🎨 Frontend: http://localhost:${port}`);
    console.log(`🔌 Backend API: http://localhost:${port}/api`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔒 Security: JWT configured, Rate limiting enabled`);
  });

  // Graceful shutdown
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

// Start the server
startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
