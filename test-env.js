import { loadEnv } from 'vite';
const processEnv = loadEnv('development', process.cwd(), '');
console.log(processEnv.VITE_SUPABASE_URL, processEnv.VITE_SUPABASE_ANON_KEY);
