const https = require('https');
const urls = [
  'https://www.chitroborno.rf.gd/packages/photography-packages/basic',
  'https://www.chitroborno.rf.gd/packages/photography-packages/classic',
  'https://www.chitroborno.rf.gd/packages/photography-packages/standard',
  'https://www.chitroborno.rf.gd/packages/photography-packages/premium'
];
urls.forEach(url => {
  https.get(url, (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => console.log(url, data.match(/[\d,]+(?:\/-)?\s*BDT/gi)));
  });
});
