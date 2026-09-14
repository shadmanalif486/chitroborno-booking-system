import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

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
    const { data, error } = await supabase.from('bookings').select('id, client_name, booking_date, wedding_date, holud_date, reception_date, other_event_date, total_price');
    if (error) { console.error(error); return; }
    
    console.log(JSON.stringify(data, null, 2));
}
run();
