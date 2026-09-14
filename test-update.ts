import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_ANON_KEY!);

const toNullable = (val: any) => {
    if (val === undefined || val === null) return null;
    if (typeof val === 'string' && val.trim() === '') return null;
    return val;
};

const toNullableNum = (val: any) => {
    const num = Number(val);
    return isNaN(num) ? 0 : num;
};

async function run() {
  const { data: bookings } = await supabase.from('bookings').select('*').limit(1);
  if (bookings && bookings.length > 0) {
    const b = bookings[0];
    const newIsPublic = !b.is_public;
    console.log("Updating booking ID:", b.id, "to is_public:", newIsPublic);
    
    const payload = {
      is_public: newIsPublic,
      client_name: b.client_name,
      total_price: b.total_price || 0,
      due_amount: b.due_amount || 0,
    };
    
    try {
        const { error, data } = await supabase
            .from('bookings')
            .update(payload)
            .eq('id', String(b.id))
            .select();
        
        if (error) {
            console.error("Error:", error);
        } else {
            console.log("Success data:", data);
        }
    } catch(err) {
        console.error("Crash:", err);
    }
  } else {
    console.log("No bookings found.");
  }
}
run();
