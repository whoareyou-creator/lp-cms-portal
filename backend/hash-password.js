const bcrypt = require('bcrypt');

async function hashPassword() {
    const password = process.argv[2] || 'admin123';
    const hashed = await bcrypt.hash(password, 10);
    console.log('Hashed password:', hashed);
    console.log('\nAdd this to your schema-postgres.sql:');
    console.log(`INSERT INTO users (username, password, email, role) 
VALUES ('admin', '${hashed}', 'admin@police.gov.lr', 'admin')
ON CONFLICT (username) DO NOTHING;`);
}

hashPassword();
