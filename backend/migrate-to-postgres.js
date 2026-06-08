const sqlite3 = require('sqlite3').verbose();
const { Pool } = require('pg');
require('dotenv').config();

const sqlite = new sqlite3.Database('./backend/police_cases.db');
const pgPool = new Pool({ 
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function migrateTable(tableName, columns) {
    return new Promise((resolve, reject) => {
        sqlite.all(`SELECT * FROM ${tableName}`, async (err, rows) => {
            if (err) {
                console.log(`Table ${tableName} doesn't exist or error:`, err.message);
                resolve(0);
                return;
            }
            
            if (rows.length === 0) {
                console.log(`No data in ${tableName}`);
                resolve(0);
                return;
            }
            
            let inserted = 0;
            for (const row of rows) {
                const placeholders = columns.map((_, i) => `$${i + 1}`).join(',');
                const values = columns.map(col => row[col]);
                
                try {
                    await pgPool.query(
                        `INSERT INTO ${tableName} (${columns.join(',')}) VALUES (${placeholders}) ON CONFLICT (id) DO NOTHING`,
                        values
                    );
                    inserted++;
                } catch (e) {
                    console.error(`Error inserting into ${tableName}:`, e.message);
                }
            }
            console.log(`Migrated ${inserted}/${rows.length} rows to ${tableName}`);
            resolve(inserted);
        });
    });
}

async function migrate() {
    console.log('Starting migration from SQLite to PostgreSQL...');
    
    // Check if DATABASE_URL is set
    if (!process.env.DATABASE_URL) {
        console.error('Please set DATABASE_URL environment variable');
        process.exit(1);
    }
    
    await migrateTable('users', ['id', 'username', 'password', 'email', 'role', 'created_at']);
    await migrateTable('cases', ['id', 'case_number', 'title', 'description', 'status', 'priority', 'assigned_to', 'created_by', 'created_at']);
    await migrateTable('case_notes', ['id', 'case_id', 'user_id', 'note', 'created_at']);
    
    console.log('Migration completed!');
    process.exit(0);
}

migrate();
