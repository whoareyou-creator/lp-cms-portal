const db = require('./backend/db');

async function testQuery() {
  try {
    await db.init();
    console.log('Database initialized');

    const result = await db.query(
      'SELECT id, username, password_hash, role, county_id FROM users WHERE username = ?',
      ['deca']
    );

    console.log('Query result:', result);
    console.log('Rows:', result.rows);
    if (result.rows && result.rows.length > 0) {
      console.log('User found:', result.rows[0]);
    }

  } catch (e) {
    console.error('Error:', e);
  }
}

testQuery();