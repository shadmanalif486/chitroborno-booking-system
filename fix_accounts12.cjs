const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const t = `            let eventCount = 1;
            const dates = [b.bookingDate, b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);`;

const r = `            let eventCount = 1;
            const dates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);`;

if (code.includes(t)) {
    code = code.replace(t, r);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Updated eventCount logic in AccountsDashboard");
} else {
    console.log("Could not find eventCount logic");
}
