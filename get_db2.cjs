const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = 'https://tkcpodlvujlukcdicwbq.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRrY3BvZGx2dWpsdWtjZGljd2JxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4NzQ1MzEsImV4cCI6MjA4NjQ1MDUzMX0.JfTjkfuzuAgj_Az0JfcLzu1enkseFRU8A2b0te9R3wA';
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
    const { data, error } = await supabase.from('bookings').select('id, booking_date, wedding_date, holud_date, reception_date, other_event_date, client_name');
    if (error) console.error(error);
    else {
        // filter for recent
        const septemberBookings = data.filter(b => 
            (b.wedding_date && b.wedding_date.includes('-09-')) || 
            (b.holud_date && b.holud_date.includes('-09-')) ||
            (b.reception_date && b.reception_date.includes('-09-')) ||
            (b.other_event_date && b.other_event_date.includes('-09-'))
        );
        console.log("September bookings:", JSON.stringify(septemberBookings, null, 2));
        
        const augustBookings = data.filter(b => 
            (b.wedding_date && b.wedding_date.includes('-08-')) || 
            (b.holud_date && b.holud_date.includes('-08-')) ||
            (b.reception_date && b.reception_date.includes('-08-')) ||
            (b.other_event_date && b.other_event_date.includes('-08-'))
        );
        console.log("August bookings:", JSON.stringify(augustBookings, null, 2));
    }
}
run();
