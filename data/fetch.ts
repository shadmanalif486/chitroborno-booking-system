import https from 'https';
const urls = [
  'https://www.chitroborno.rf.gd/packages/outdoor-packages/classic',
  'https://www.chitroborno.rf.gd/packages/outdoor-packages/standard',
  'https://www.chitroborno.rf.gd/packages/outdoor-packages/premium'
];
urls.forEach(url => {
  https.get(url, (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      const text = data.replace(/<[^>]+>/g, '');
      const match = text.match(/.{0,20}BDT.{0,20}/gi);
      const h = data.match(/<h[1-3][^>]*>(.*?)<\/h[1-3]>/gi);
      console.log(url);
      console.log('Matches:', match);
      console.log('Headings:', h);
    });
  });
});
