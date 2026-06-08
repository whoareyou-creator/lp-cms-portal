const fs = require('fs');
const path = require('path');

async function checkUsers() {
  const dbPath = path.join(__dirname, 'police_cases.db');

  try {
    // Try to use sql.js as fallback (same as main server)
    const initSqlJs = require('sql.js');
    const SQL = await initSqlJs({ locateFile: (file) => path.join(path.dirname(require.resolve('sql.js')), file) });

    let data = null;
    if (fs.existsSync(dbPath)) {
      const fileBuffer = fs.readFileSync(dbPath);
      data = new Uint8Array(fileBuffer);
    }

    const db = new SQL.Database(data);

    console.log('Connected to database using sql.js');

    // Check if users table exists
    const tablesResult = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='users'");
    if (tablesResult.length === 0 || tablesResult[0].values.length === 0) {
      console.log('Users table does not exist');
      return;
    }

    // Query all users
    const usersResult = db.exec("SELECT id, username, password_hash, role, county_id, created_at FROM users");

    if (usersResult.length === 0 || usersResult[0].values.length === 0) {
      console.log('No users found in database');
      return;
    }

    console.log('Found users in database:');
    console.log('ID | Username | Role | County ID | Created At');
    console.log('---|----------|------|-----------|------------');

    usersResult[0].values.forEach(row => {
      console.log(`${row[0]} | ${row[1]} | ${row[2]} | ${row[3] || 'NULL'} | ${row[4] || 'NULL'}`);
    });

    // Check for default admin user
    const adminResult = db.exec("SELECT * FROM users WHERE username = 'dortusnimely'");
    if (adminResult.length > 0 && adminResult[0].values.length > 0) {
      console.log('\nDefault admin user found: dortusnimely');
    } else {
      console.log('\nDefault admin user NOT found');
    }

  } catch (error) {
    console.error('Error checking database:', error.message);
  }
}

checkUsers();