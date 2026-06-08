const bcrypt = require('bcrypt');

async function testPassword() {
  const hash = '$2b$10$tSzuUIzNP7YJ.m0JwikiDe7MOVAeDUh3XdKpAjfZyzx3r5XiBfm4q';
  const password = 'deca';

  const match = await bcrypt.compare(password, hash);
  console.log('Password match:', match);

  // Also test generating a new hash
  const newHash = await bcrypt.hash('deca', 10);
  console.log('New hash:', newHash);

  const newMatch = await bcrypt.compare('deca', newHash);
  console.log('New hash match:', newMatch);
}

testPassword();