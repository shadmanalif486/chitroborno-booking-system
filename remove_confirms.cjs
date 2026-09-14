const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

code = code.replace(`    if (!confirm("Are you sure you want to delete this assignment?")) return;`, `    // Removed confirm for iframe compatibility`);
code = code.replace(`        if (!confirm(\`Clear due amount (৳\${assignment.paymentAmount - assignment.paidAmount}) for \${assignment.eventTitle}?\`)) return;`, `    // Removed confirm for iframe compatibility`);
code = code.replace(`        if(!window.confirm("Delete this assignment?")) return;`, `    // Removed confirm for iframe compatibility`);

fs.writeFileSync('src/BookingApp.tsx', code);
console.log("Removed confirms");
