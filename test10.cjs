const https = require('https');
const url = 'https://tkcpodlvujlukcdicwbq.supabase.co/rest/v1/bookings?select=*';
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRrY3BvZGx2dWpsdWtjZGljd2JxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4NzQ1MzEsImV4cCI6MjA4NjQ1MDUzMX0.JfTjkfuzuAgj_Az0JfcLzu1enkseFRU8A2b0te9R3wA';

const options = { headers: { 'apikey': key, 'Authorization': `Bearer ${key}` } };

https.get(url, options, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const json = JSON.parse(data);
    
    const mapBooking = (b) => {
      const safeB = b || {};
      return {
        bookingDate: safeB.booking_date || '',
        groomName: safeB.groom_name || '',
        brideName: safeB.bride_name || '',
        holudDate: safeB.holud_date || '',
        weddingDate: safeB.wedding_date || '',
        receptionDate: safeB.reception_date || '',
        otherEventDate: safeB.other_event_date || '',
        clientName: safeB.client_name || ''
      };
    };
    
    const mapped = json.map(mapBooking);
    
    const selectedMonth = '2026-07';
    mapped.forEach(b => {
        const dates = [b.bookingDate, b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
        const monthDates = dates.filter(date => date && date.startsWith(selectedMonth));
        if (monthDates.length > 0) {
            console.log(b.clientName, "has", monthDates.length, "month dates and", dates.length, "total dates", monthDates);
        }
    });
  });
});
