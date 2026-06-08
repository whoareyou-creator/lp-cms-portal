const db = require('./db');

async function checkDb() {
  try {
    await db.init();
    console.log('Database initialized');

    const users = await db.query('SELECT id, username, role FROM users');
    console.log('Users:', users.rows);

    const cases = await db.query('SELECT COUNT(*) as count FROM police_cases');
    console.log('Total cases:', cases.rows[0].count);

  } catch (e) {
    console.error('Error:', e);
  }
}

checkDb();