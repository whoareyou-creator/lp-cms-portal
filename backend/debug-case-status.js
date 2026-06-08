const db = require('./db');
(async () => {
  await db.init();
  const users = await db.query('SELECT id, username, role, county_id FROM users ORDER BY id');
  console.log('USERS', JSON.stringify(users.rows, null, 2));
  const counties = await db.query('SELECT id, name FROM counties ORDER BY id');
  console.log('COUNTIES', JSON.stringify(counties.rows, null, 2));
  const cases = await db.query('SELECT id, case_number, county, status, priority, user_id FROM police_cases ORDER BY id');
  console.log('CASES', JSON.stringify(cases.rows, null, 2));
  const group = await db.query('SELECT county, COUNT(*) as count FROM police_cases GROUP BY county');
  console.log('CASES_BY_COUNTY', JSON.stringify(group.rows, null, 2));
  process.exit(0);
})();
