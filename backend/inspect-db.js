const fs = require('fs');
const path = require('path');
const dbPath = path.join(__dirname, 'police_cases.db');
console.log('DB Path:', dbPath);
console.log('Exists:', fs.existsSync(dbPath));
if (fs.existsSync(dbPath)) {
  const stats = fs.statSync(dbPath);
  console.log('Size:', stats.size, 'bytes');
}
try {
  const initSqlJs = require('sql.js');
  initSqlJs({ locateFile: (file) => path.join(path.dirname(require.resolve('sql.js')), file) })
    .then((SQL) => {
      const data = fs.readFileSync(dbPath);
      const db = new SQL.Database(new Uint8Array(data));
      const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table';");
      console.log('Tables:', tables.length ? tables[0].values.map((r) => r[0]) : []);
      const inspect = ['users', 'cases', 'documents', 'notifications', 'audit_logs'];
      inspect.forEach((tbl) => {
        try {
          const res = db.exec(`SELECT COUNT(*) AS c FROM ${tbl};`);
          if (res.length) console.log(`${tbl}:`, res[0].values[0].c);
        } catch (err) {
          console.log(`${tbl}: not available`);
        }
      });
    })
    .catch((err) => {
      console.error('sql.js load failed:', err.message);
      process.exit(1);
    });
} catch (err) {
  console.error('require sql.js failed:', err.message);
  process.exit(1);
}
