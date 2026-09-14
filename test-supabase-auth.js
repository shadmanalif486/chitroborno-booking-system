import { createClient } from '@supabase/supabase-js';
const supabaseUrl = 'https://tkcpodlvujlukcdicwbq.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRrY3BvZGx2dWpsdWtjZGljd2JxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4NzQ1MzEsImV4cCI6MjA4NjQ1MDUzMX0.JfTjkfuzuAgj_Az0JfcLzu1enkseFRU8A2b0te9R3wA';

const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false }
});

async function run() {
    console.log("Attempting signin...");
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: "shadmanalif486@gmail.com",
            password: "testpassword"
        });
        console.log("Data:", data);
        console.log("Error:", error);
    } catch (e) {
        console.error("Exception:", e);
    }
}
run();
