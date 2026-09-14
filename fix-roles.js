import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://tkcpodlvujlukcdicwbq.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRrY3BvZGx2dWpsdWtjZGljd2JxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4NzQ1MzEsImV4cCI6MjA4NjQ1MDUzMX0.JfTjkfuzuAgj_Az0JfcLzu1enkseFRU8A2b0te9R3wA';
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  await supabase.from('profiles').update({ role: 'photographer' }).eq('email', 'worker1@mail.com');
  await supabase.from('profiles').update({ role: 'photographer' }).eq('email', 'worker2@mail.com');
  await supabase.from('profiles').update({ role: 'photographer' }).eq('email', 'masum@gmail.com');
  
  const { data: profiles } = await supabase.from('profiles').select('email, role').in('email', ['worker1@mail.com', 'worker2@mail.com', 'masum@gmail.com']);
  console.log("Updated roles:", profiles);
}
run();
