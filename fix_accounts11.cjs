const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const t1 = `            bookings.forEach(b => {
                const eventDates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                const dates = eventDates.length > 0 ? eventDates : [b.bookingDate, b.submissionDate].filter(Boolean);`;

const r1 = `            bookings.forEach(b => {
                const dates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);`;

if (code.includes(t1)) {
    code = code.replace(t1, r1);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Updated months extraction logic");
} else {
    console.log("Could not find months extraction logic");
}
