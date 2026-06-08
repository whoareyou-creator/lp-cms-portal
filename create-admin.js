const bcrypt = require('bcrypt');
const { Pool } = require('pg');
require('dotenv').config();

async function createAdmin() {
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    });
    
    try {
        // Hash password 'admin123'
        const hashedPassword = await bcrypt.hash('admin123', 10);
        
        // Insert admin user
        const result = await pool.query(
            `INSERT INTO users (username, password, email, role) 
             VALUES ('admin', $1, 'admin@police.gov.lr', 'admin')
             ON CONFLICT (username) DO UPDATE SET 
             password = EXCLUDED.password,
             email = EXCLUDED.email
             RETURNING id, username, role`,
            [hashedPassword]
        );
        
        console.log('✅ Admin user created/updated:');
        console.log('  Username:', result.rows[0].username);
        console.log('  Role:', result.rows[0].role);
        console.log('  Password: admin123');
        
        await pool.end();
    } catch (err) {
        console.error('❌ Error creating admin:', err.message);
    }
}

createAdmin();
