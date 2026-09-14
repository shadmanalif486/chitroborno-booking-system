const fs = require('fs');
let code = fs.readFileSync('services/storageService.ts', 'utf-8');
code = code.replace(`      booking_id: assignment.bookingId || null,\n      booking_id: assignment.bookingId || null,`, `      booking_id: assignment.bookingId || null,`);
fs.writeFileSync('services/storageService.ts', code);
