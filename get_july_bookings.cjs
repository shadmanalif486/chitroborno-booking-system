const https = require('https');
const url = 'https://tkcpodlvujlukcdicwbq.supabase.co/rest/v1/bookings?select=*';
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRrY3BvZGx2dWpsdWtjZGljd2JxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4NzQ1MzEsImV4cCI6MjA4NjQ1MDUzMX0.JfTjkfuzuAgj_Az0JfcLzu1enkseFRU8A2b0te9R3wA';

const options = {
  headers: {
    'apikey': key,
    'Authorization': `Bearer ${key}`
  }
};

https.get(url, options, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const json = JSON.parse(data);
    let julyEvents = 0;
    const names = [];
    json.forEach(b => {
      const dates = [
        b.booking_date,
        b.wedding_date,
        b.holud_date,
        b.reception_date,
        b.other_event_date,
        b.submission_date
      ].filter(Boolean);
      if (dates.some(d => d.includes('-07-'))) {
        julyEvents++;
        names.push(b.client_name + " : " + JSON.stringify(dates));
      }
    });
    console.log("Total July Bookings in 'bookings' table:", julyEvents);
    console.log("Details:", names);
  });
});
