const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const t1 = `                const dates = [b.bookingDate, b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                if (dates.length === 0 && b.submissionDate) dates.push(b.submissionDate);
                return dates.some(date => date && date.startsWith(selectedMonth));`;
const r1 = `                const dates = [b.bookingDate, b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean).sort();
                const primaryDate = dates.length > 0 ? dates[0] : (b.submissionDate || '');
                return primaryDate.startsWith(selectedMonth);`;

const t2 = `                    a.eventSchedule.forEach(s => {
                        if (s.date) dates.push(s.date);
                    });
                }
                return dates.some(date => date && date.startsWith(selectedMonth));`;
const r2 = `                    a.eventSchedule.forEach(s => {
                        if (s.date) dates.push(s.date);
                    });
                }
                dates.sort();
                const primaryDate = dates.length > 0 ? dates[0] : '';
                return primaryDate.startsWith(selectedMonth);`;

code = code.replace(t1, r1);
code = code.replace(t2, r2);
fs.writeFileSync('src/BookingApp.tsx', code);
console.log("Replaced");
