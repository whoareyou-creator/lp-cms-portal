const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

pool.connect((err, client, release) => {
    if (err) {
        console.error('Error connecting to PostgreSQL:', err.stack);
    } else {
        console.log('Connected to PostgreSQL database');
        release();
    }
});

async function initDatabase() {
    const fs = require('fs');
    const schema = fs.readFileSync('./backend/schema-postgres.sql', 'utf8');
    
    try {
        await pool.query(schema);
        console.log('Database schema initialized successfully');
    } catch (err) {
        console.error('Error initializing schema:', err);
    }
}

module.exports = {
    query: (text, params) => pool.query(text, params),
    pool,
    initDatabase
};
