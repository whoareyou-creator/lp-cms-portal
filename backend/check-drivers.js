const drivers = ['better-sqlite3', 'sqlite3', 'sql.js'];
for (const name of drivers) {
  try {
    require(name);
    console.log(`${name} OK`);
  } catch (err) {
    console.error(`${name} ERR`, err.message);
  }
}
