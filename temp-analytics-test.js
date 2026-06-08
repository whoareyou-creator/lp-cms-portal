const http = require('http');
const data = JSON.stringify({ username: 'dortusnimely', password: 'dortusnimely' });

const loginOptions = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(data)
  }
};

const loginReq = http.request(loginOptions, (res) => {
  let body = '';
  res.on('data', (chunk) => (body += chunk));
  res.on('end', () => {
    const token = JSON.parse(body).token;
    const options = {
      hostname: 'localhost',
      port: 3001,
      path: '/api/analytics/cases/stats',
      method: 'GET',
      headers: {
        Authorization: 'Bearer ' + token
      }
    };

    const req = http.request(options, (res) => {
      let result = '';
      res.on('data', (chunk) => (result += chunk));
      res.on('end', () => {
        console.log(result);
      });
    });

    req.on('error', console.error);
    req.end();
  });
});

loginReq.on('error', console.error);
loginReq.write(data);
loginReq.end();
