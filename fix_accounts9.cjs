const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const t = `<h2 className="text-2xl font-bold">Accounts Overview</h2>`;
const r = `<h2 className="text-2xl font-bold">Accounts Overview <span className="text-sm text-red-500 font-normal">({filteredBookings.length} bookings, {filteredAssignments.length} assignments in filter)</span></h2>`;

if (code.includes(t)) {
    code = code.replace(t, r);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Injected debug banner");
} else {
    console.log("Could not find banner target");
}
