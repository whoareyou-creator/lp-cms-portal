// Database migration script for case_notes table updates
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'police_cases.db');

try {
  // Check if database exists
  if (!fs.existsSync(dbPath)) {
    console.log('Database does not exist, no migration needed');
    process.exit(0);
  }

  // Use sqlite3 to run migrations
  const sqlite3 = require('sqlite3').verbose();
  const db = new sqlite3.Database(dbPath);

  console.log('Running database migrations...');

  // Check if case_notes table exists and what columns it has
  db.all("PRAGMA table_info(case_notes)", (err, columns) => {
    if (err) {
      console.error('Error checking table info:', err);
      process.exit(1);
    }

    const columnNames = columns.map(col => col.name);
    console.log('Current case_notes columns:', columnNames);

    // Check if we need to add missing columns
    const migrations = [];

    if (!columnNames.includes('note_type')) {
      migrations.push("ALTER TABLE case_notes ADD COLUMN note_type TEXT DEFAULT 'update'");
    }

    if (!columnNames.includes('severity')) {
      migrations.push("ALTER TABLE case_notes ADD COLUMN severity TEXT DEFAULT 'normal'");
    }

    if (!columnNames.includes('created_by')) {
      migrations.push("ALTER TABLE case_notes ADD COLUMN created_by INTEGER");
    }

    if (!columnNames.includes('updated_at')) {
      migrations.push("ALTER TABLE case_notes ADD COLUMN updated_at TIMESTAMP");
    }

    // Remove old columns if they exist
    if (columnNames.includes('officer_id')) {
      migrations.push("ALTER TABLE case_notes DROP COLUMN officer_id");
    }

    if (columnNames.includes('officer_name')) {
      migrations.push("ALTER TABLE case_notes DROP COLUMN officer_name");
    }

    if (migrations.length === 0) {
      console.log('No migrations needed');
      db.close();
      return;
    }

    console.log('Applying migrations:', migrations.length);

    // Apply migrations sequentially
    let index = 0;
    const applyNext = () => {
      if (index >= migrations.length) {
        console.log('All migrations applied successfully');
        db.close();
        return;
      }

      const migration = migrations[index];
      console.log(`Applying: ${migration}`);

      db.run(migration, (err) => {
        if (err) {
          console.error('Migration failed:', migration, err);
          db.close();
          process.exit(1);
        }

        index++;
        applyNext();
      });
    };

    applyNext();
  });

} catch (error) {
  console.error('Migration script error:', error);
  process.exit(1);
}