const bcrypt = require('bcrypt');

async function findPassword() {
  const hash = '$2b$12$CbTCnKK5AaFCsondvZNDveJKomSOn/gRac0eyHdsj9smXUFL28l0y';
  const passwords = ['deca', 'admin', 'password', '123456', 'admin123', 'test', '123'];

  for (const pwd of passwords) {
    const match = await bcrypt.compare(pwd, hash);
    console.log(`${pwd}: ${match}`);
  }
}

findPassword();