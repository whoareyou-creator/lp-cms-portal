const http = require('http');
const data = JSON.stringify({ username: 'dortusnimely', password: 'dortusnimely' });
const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(data)
  }
};
const req = http.request(options, (res) => {
  let body = '';
  res.on('data', (chunk) => body += chunk);
  res.on('end', () => {
    console.log('STATUS', res.statusCode);
    console.log('HEADERS', JSON.stringify(res.headers));
    console.log('BODY', body);
  });
});
req.on('error', (err) => {
  console.error('ERR', err.message);
});
req.write(data);
req.end();
