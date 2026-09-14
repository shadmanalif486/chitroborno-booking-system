const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const t3 = `                dates.forEach(date => {
                    if (date) {
                        const monthMatch = date.match(/^(\\d{4}-\\d{2})/);
                        const yearMatch = date.match(/^(\\d{4})/);
                        if (monthMatch) months.add(monthMatch[1]);
                        if (yearMatch) years.add(yearMatch[1]);
                    }
                });`;

const r3 = `                dates.forEach(date => {
                    if (date) {
                        try {
                            const d = new Date(date);
                            if (!isNaN(d.getTime())) {
                                const m = \`\${d.getFullYear()}-\${String(d.getMonth() + 1).padStart(2, '0')}\`;
                                const y = \`\${d.getFullYear()}\`;
                                months.add(m);
                                years.add(y);
                            }
                        } catch(e) {}
                        
                        // Fallback regex just in case
                        const monthMatch = String(date).match(/^(\\d{4}-\\d{2})/);
                        const yearMatch = String(date).match(/^(\\d{4})/);
                        if (monthMatch) months.add(monthMatch[1]);
                        if (yearMatch) years.add(yearMatch[1]);
                    }
                });`;

// We have two places with this exact block: bookings.forEach and assignments.forEach.
let count = 0;
while (code.includes(t3)) {
    code = code.replace(t3, r3);
    count++;
}
if (count > 0) {
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Success3, replaced " + count + " times");
} else {
    console.log("Not found3");
}
