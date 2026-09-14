const https = require('https');
const url = 'https://tkcpodlvujlukcdicwbq.supabase.co/rest/v1/assignments?select=*';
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
    let julyAssignments = 0;
    const names = [];
    json.forEach(a => {
      const dates = [
        a.event_date
      ].filter(Boolean);
      if (a.event_schedule) {
          try {
              const schedule = typeof a.event_schedule === 'string' ? JSON.parse(a.event_schedule) : a.event_schedule;
              if (Array.isArray(schedule)) {
                  schedule.forEach(s => {
                      if (s.date) dates.push(s.date);
                  });
              }
          } catch(e){}
      }
      if (dates.some(d => d.includes('-07-'))) {
        julyAssignments++;
        names.push(a.client_name + " : " + JSON.stringify(dates));
      }
    });
    console.log("Total July Assignments:", julyAssignments);
    console.log("Details:", names);
  });
});
