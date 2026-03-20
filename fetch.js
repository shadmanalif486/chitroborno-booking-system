const https = require('https');
https.get('https://www.chitroborno.rf.gd/packages/photography-packages/basic', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log(data));
});
