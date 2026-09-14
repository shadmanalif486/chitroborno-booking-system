import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

// Fallback to reading the .env or .env.local file if not in process.env
import fs from 'fs';
let envFile = '';
try { envFile = fs.readFileSync('.env', 'utf8'); } catch(e) {}
let anonKey = '';
let url = '';
envFile.split('\n').forEach(line => {
    if (line.startsWith('VITE_SUPABASE_URL=')) url = line.split('=')[1].trim();
    if (line.startsWith('VITE_SUPABASE_ANON_KEY=')) anonKey = line.split('=')[1].trim();
});

const supabase = createClient(process.env.VITE_SUPABASE_URL || url, process.env.VITE_SUPABASE_ANON_KEY || anonKey);
async function run() {
    const { data, error } = await supabase.from('bookings').select('*');
    if (error) { console.error(error); return; }
    
    const septBookings = data.filter(b => 
        (b.wedding_date && b.wedding_date.includes('2026-09')) || 
        (b.holud_date && b.holud_date.includes('2026-09')) || 
        (b.reception_date && b.reception_date.includes('2026-09')) || 
        (b.other_event_date && b.other_event_date.includes('2026-09')) ||
        (b.booking_date && b.booking_date.includes('2026-09'))
    );
    console.log(JSON.stringify(septBookings, null, 2));
}
run();
