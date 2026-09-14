import { createClient } from '@supabase/supabase-js';
const supabaseUrl = 'https://tkcpodlvujlukcdicwbq.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRrY3BvZGx2dWpsdWtjZGljd2JxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4NzQ1MzEsImV4cCI6MjA4NjQ1MDUzMX0.JfTjkfuzuAgj_Az0JfcLzu1enkseFRU8A2b0te9R3wA';
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const { data, error } = await supabase.from('profiles').select('*');
  console.log('Profiles:', JSON.stringify(data, null, 2));
  console.log('Error:', error);
}
run();
