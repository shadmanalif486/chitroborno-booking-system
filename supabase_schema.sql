-- FIX: Disable Security Rules (RLS)
ALTER TABLE bookings DISABLE ROW LEVEL SECURITY;
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE assignments DISABLE ROW LEVEL SECURITY;

-- CLEANUP: Remove Old Policies
DROP POLICY IF EXISTS "Enable read access for all users" ON bookings;
DROP POLICY IF EXISTS "Enable insert for all users" ON bookings;
DROP POLICY IF EXISTS "Enable update for all users" ON bookings;

-- TYPE FIX: Ensure status is TEXT
ALTER TABLE bookings ALTER COLUMN status TYPE TEXT;

-- PERMISSIONS: Grant Full Access
GRANT ALL ON TABLE bookings TO anon, authenticated, service_role;
GRANT ALL ON TABLE profiles TO anon, authenticated, service_role;
GRANT ALL ON TABLE assignments TO anon, authenticated, service_role;

-- PERFORMANCE: Add Indexes
CREATE INDEX IF NOT EXISTS idx_bookings_client ON bookings(client_id);
CREATE INDEX IF NOT EXISTS idx_assignments_worker ON assignments(worker_id);

-- NEW COLUMNS (Run this part if not already present)
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS bride_name TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS groom_name TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_time TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS file_delivery_date TEXT;
