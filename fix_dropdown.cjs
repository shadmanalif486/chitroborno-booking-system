const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const t = `new Date(m + '-01').toLocaleString('en-default', { month: 'long', year: 'numeric' })`;
const r = `new Date(Number(m.split('-')[0]), Number(m.split('-')[1]) - 1, 1).toLocaleString('en-default', { month: 'long', year: 'numeric' })`;

if (code.includes(t)) {
    code = code.split(t).join(r);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Fixed dropdown month rendering");
} else {
    console.log("Could not find dropdown rendering");
}
