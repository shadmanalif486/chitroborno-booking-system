const fs = require('fs');

if (fs.existsSync('supabase_schema.sql')) {
    let code = fs.readFileSync('supabase_schema.sql', 'utf-8');
    const targetSql = `ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_location TEXT;`;
    const replacementSql = `ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_location TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS needs_album BOOLEAN DEFAULT FALSE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS needs_pendrive BOOLEAN DEFAULT FALSE;`;
    
    if (code.includes(targetSql)) {
        code = code.replace(targetSql, replacementSql);
        fs.writeFileSync('supabase_schema.sql', code);
        console.log("SQL code updated in supabase_schema.sql");
    }
}
