const fs = require('fs');

let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const targetSql = `ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_location TEXT;`;
const replacementSql = `ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_location TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS needs_album BOOLEAN DEFAULT FALSE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS needs_pendrive BOOLEAN DEFAULT FALSE;`;

if (code.includes(targetSql)) {
    code = code.replace(targetSql, replacementSql);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("SQL code updated in BookingApp.tsx");
} else {
    console.log("Failed to update SQL code in BookingApp.tsx");
}
