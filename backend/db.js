const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'police_cases.db');
let adapter = null;
let dbEngineValue = 'none';

function createSqlite3Adapter(driver) {
  const instance = new driver.Database(dbPath, (err) => {
    if (err) {
      console.error('Error opening sqlite3 database:', err);
      return;
    }
    console.log('sqlite3 database connected successfully');
    instance.run('PRAGMA journal_mode = WAL');
    instance.run('PRAGMA synchronous = NORMAL');
    instance.run('PRAGMA cache_size = 10000');
    instance.run('PRAGMA foreign_keys = ON');
    instance.run('PRAGMA temp_store = MEMORY');
  });

  return {
    query: (sql, params = []) => new Promise((resolve, reject) => {
      instance.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve({ rows: rows || [] });
      });
    }),
    run: (sql, params = []) => new Promise((resolve, reject) => {
      instance.run(sql, params, function(err) {
        if (err) return reject(err);
        resolve({ lastID: this.lastID, changes: this.changes });
      });
    }),
    exec: (sql) => new Promise((resolve, reject) => {
      instance.exec(sql, (err) => {
        if (err) return reject(err);
        resolve();
      });
    }),
    db: instance,
  };
}

function createBetterSqlite3Adapter(driver) {
  const instance = new driver(dbPath);
  instance.pragma('journal_mode = WAL');
  instance.pragma('synchronous = NORMAL');
  instance.pragma('cache_size = 10000');
  instance.pragma('foreign_keys = ON');

  return {
    query: (sql, params = []) => {
      const stmt = instance.prepare(sql);
      const rows = stmt.all(params);
      return Promise.resolve({ rows });
    },
    run: (sql, params = []) => {
      const stmt = instance.prepare(sql);
      const info = stmt.run(params);
      return Promise.resolve({ lastID: info.lastInsertRowid, changes: info.changes });
    },
    exec: (sql) => {
      instance.exec(sql);
      return Promise.resolve();
    },
    db: instance,
  };
}

async function createSqlJsAdapter(moduleInit) {
  const SQL = await moduleInit({ locateFile: (file) => path.join(path.dirname(require.resolve('sql.js')), file) });
  let data = null;
  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    data = new Uint8Array(fileBuffer);
  }

  const instance = new SQL.Database(data);

  const persistDatabase = () => {
    const out = instance.export();
    fs.writeFileSync(dbPath, Buffer.from(out));
  };

  return {
    query: (sql, params = []) => {
      try {
        const stmt = instance.prepare(sql);
        stmt.bind(params);
        const rows = [];
        while (stmt.step()) {
          rows.push(stmt.getAsObject());
        }
        stmt.free();
        return Promise.resolve({ rows });
      } catch (err) {
        return Promise.reject(err);
      }
    },
    run: (sql, params = []) => {
      try {
        const stmt = instance.prepare(sql);
        stmt.bind(params);
        stmt.step();
        stmt.free();
        persistDatabase();
        return Promise.resolve({ lastID: null, changes: 1 });
      } catch (err) {
        return Promise.reject(err);
      }
    },
    exec: (sql) => {
      try {
        instance.run(sql);
        persistDatabase();
        return Promise.resolve();
      } catch (err) {
        return Promise.reject(err);
      }
    },
    db: instance,
  };
}

async function createMemoryAdapter() {
  const users = [];

  // Ensure default admin user exists for quick login demo
  const bcrypt = require('bcrypt');
  const hashed = await bcrypt.hash('dortusnimely', 10);
  users.push({ id: 1, username: 'dortusnimely', password_hash: hashed, role: 'admin', county_id: null });

  return {
    query: async (sql, params = []) => {
      const lower = sql.trim().toLowerCase();
      if (lower.startsWith('select') && lower.includes('from users')) {
        const username = params[0];
        const row = users.find(u => u.username === username);
        return { rows: row ? [row] : [] };
      }
      return { rows: [] };
    },
    run: async (sql, params = []) => {
      const lower = sql.trim().toLowerCase();
      if (lower.startsWith('insert into users')) {
        const [username, passwordHash, role, countyId] = params;
        const id = users.length + 1;
        users.push({ id, username, password_hash: passwordHash, role, county_id: countyId });
        return { lastID: id, changes: 1 };
      }
      if (lower.startsWith('update users set')) {
        const [passwordHash, id] = params;
        const user = users.find(u => u.id === id || u.username === id);
        if (user) {
          user.password_hash = passwordHash;
          return { lastID: user.id, changes: 1 };
        }
      }
      return { lastID: null, changes: 0 };
    },
    exec: async () => {
      return;
    },
    db: null,
  };
}

async function initAdapter() {
  // Try native modules
  try {
    const betterSqlite3 = require('better-sqlite3');
    console.log('Using better-sqlite3 database driver');
    adapter = createBetterSqlite3Adapter(betterSqlite3);
    dbEngineValue = 'better-sqlite3';
    return;
  } catch (err) {
    console.warn('better-sqlite3 not available');
  }

  try {
    const sqlite3 = require('sqlite3').verbose();
    console.log('Using sqlite3 database driver');
    adapter = createSqlite3Adapter(sqlite3);
    dbEngineValue = 'sqlite3';
    return;
  } catch (err) {
    console.warn('sqlite3 not available');
  }

  try {
    const sqljs = require('sql.js');
    console.log('Using sql.js (WASM) database driver');
    adapter = await createSqlJsAdapter(sqljs);
    dbEngineValue = 'sql.js';
    return;
  } catch (err) {
    console.warn('sql.js not available -', err.message || err);
  }

  console.warn('Falling back to memory DB adapter');
  adapter = await createMemoryAdapter();
  dbEngineValue = 'memory';
}

const initPromise = initAdapter();

module.exports = {
  init: async () => {
    await initPromise;
  },
  query: async (sql, params = []) => {
    await initPromise;
    return adapter.query(sql, params);
  },
  run: async (sql, params = []) => {
    await initPromise;
    return adapter.run(sql, params);
  },
  exec: async (sql) => {
    await initPromise;
    return adapter.exec(sql);
  },
  db: null,
  dbEngine: () => dbEngineValue,
};
