const fs = require('fs');

let storageCode = fs.readFileSync('services/storageService.ts', 'utf-8');

if (!storageCode.includes('bookingId: a.booking_id')) {
    storageCode = storageCode.replace(`  workerId: a.worker_id,`, `  workerId: a.worker_id,\n  bookingId: a.booking_id,`);
    storageCode = storageCode.replace(`      worker_id: assignment.workerId,`, `      worker_id: assignment.workerId,\n      booking_id: assignment.bookingId || null,`);
    storageCode = storageCode.replace(`      event_title: assignment.eventTitle,`, `      booking_id: assignment.bookingId || null,\n      event_title: assignment.eventTitle,`);
    fs.writeFileSync('services/storageService.ts', storageCode);
    console.log("Updated storageService.ts");
}
