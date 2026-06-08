const axios = require('axios');

async function testAnalytics() {
  try {
    console.log('Logging in...');
    const loginData = {
      username: 'deca',
      password: 'admin123'
    };
    console.log('Sending:', loginData);

    const loginRes = await axios.post('http://localhost:3001/api/auth/login', loginData);
    console.log('Login response status:', loginRes.status);
    console.log('Login response data:', loginRes.data);

    const token = loginRes.data.token;
    console.log('Token received, length:', token ? token.length : 'null');

    console.log('Fetching analytics stats...');
    const statsRes = await axios.get('http://localhost:3001/api/analytics/cases/stats', {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Analytics stats:', JSON.stringify(statsRes.data, null, 2));

  } catch (e) {
    console.log('Error status:', e.response?.status);
    console.log('Error data:', e.response?.data);
    console.log('Error message:', e.message);
    if (e.response?.status === 401) {
      console.log('Trying with different user...');
      // Try with another user
      try {
        const loginRes2 = await axios.post('http://localhost:3001/api/auth/login', {
          username: '001',
          password: 'admin123'
        });
        console.log('001 login success');
      } catch (e2) {
        console.log('001 login failed:', e2.response?.data);
      }
    }
  }
}

testAnalytics();