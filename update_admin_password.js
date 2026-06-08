const db = require('./backend/db');
const bcrypt = require('bcrypt');

async function updateAdminPassword() {
  try {
    await db.init();
    console.log('Database initialized');

    const newPassword = 'admin123';
    const hash = await bcrypt.hash(newPassword, 10);
    console.log('New password hash:', hash);

    const result = await db.run(
      'UPDATE users SET password_hash = ? WHERE username = ?',
      [hash, 'deca']
    );

    console.log('Update result:', result);

    // Verify
    const user = await db.query('SELECT id, username, password_hash FROM users WHERE username = ?', ['deca']);
    console.log('Updated user:', user.rows[0]);

  } catch (e) {
    console.error('Error:', e);
  }
}

updateAdminPassword();