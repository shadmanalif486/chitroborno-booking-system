-- Comprehensive Supabase Schema Fix
-- This script ensures all tables have the correct columns and permissions

-- 1. Disable RLS (Critical for direct updates from client when authentication is decoupled or simplified)
ALTER TABLE bookings DISABLE ROW LEVEL SECURITY;
ALTER TABLE assignments DISABLE ROW LEVEL SECURITY;
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;

-- 2. Create tables if they don't exist (Basic structure)
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY,
    name TEXT,
    email TEXT,
    phone TEXT,
    role TEXT,
    joined_date TEXT,
    photo_url TEXT
);

CREATE TABLE IF NOT EXISTS bookings (
    id SMALLSERIAL PRIMARY KEY,
    client_id TEXT,
    client_name TEXT,
    client_email TEXT,
    client_phone TEXT,
    address TEXT,
    booking_date TEXT,
    status TEXT DEFAULT 'pending',
    submission_date TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assignments (
    id SMALLSERIAL PRIMARY KEY,
    worker_id TEXT,
    event_title TEXT,
    event_date TEXT,
    status TEXT DEFAULT 'assigned',
    payment_amount NUMERIC DEFAULT 0,
    paid_amount NUMERIC DEFAULT 0
);

-- 3. Add Missing Columns to Bookings (Exhaustive)
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS groom_name TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS bride_name TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS package_name TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT TRUE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_pin TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cover_photo_url TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gallery_link TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS video_gallery_link TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS client_delivery_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS video_delivery_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS instant_photo_delivery BOOLEAN DEFAULT FALSE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS photographer_count NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cinematographer_count NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS drone_duration TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS payment_method_number TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS total_price NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS advance_payment NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS due_amount NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS holud_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS wedding_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS reception_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS other_event_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_location TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS needs_album BOOLEAN DEFAULT FALSE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS needs_pendrive BOOLEAN DEFAULT FALSE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_type TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS company_name TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS person_name TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS birthday_age TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS shoot_type TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS extra_dates JSONB DEFAULT '[]'::jsonb;

-- 4. Add Missing Columns to Assignments
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS booking_id TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS bride_name TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS groom_name TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_time TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_location TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS file_delivery_date TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS delivery_time TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS file_status TEXT DEFAULT 'pending';
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_schedule JSONB;

-- 5. Fix Data Types if needed
ALTER TABLE bookings ALTER COLUMN status SET DATA TYPE TEXT;

-- 6. Grant Full Permissions
GRANT ALL ON TABLE bookings TO anon, authenticated, service_role;
GRANT ALL ON TABLE assignments TO anon, authenticated, service_role;
GRANT ALL ON TABLE profiles TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

-- Success Message: Database should be healthy now!
