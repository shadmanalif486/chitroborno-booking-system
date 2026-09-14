const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const t2 = `    const filteredAssignments = useMemo(() => {
        return selectedMonth === 'all'
            ? allAssignments
            : allAssignments.filter(a => {
                const dates = [a.eventDate].filter(Boolean);
                if (a.eventSchedule && a.eventSchedule.length > 0) {
                    a.eventSchedule.forEach(s => {
                        if (s.date) dates.push(s.date);
                    });
                }
                return dates.length > 0 ? dates.some(d => d.startsWith(selectedMonth)) : false;
            });
    }, [allAssignments, selectedMonth]);`;

const r2 = `    const filteredAssignments = useMemo(() => {
        return selectedMonth === 'all'
            ? allAssignments
            : allAssignments.filter(a => {
                const dates = [a.eventDate].filter(Boolean);
                if (a.eventSchedule && a.eventSchedule.length > 0) {
                    a.eventSchedule.forEach(s => {
                        if (s.date) dates.push(s.date);
                    });
                }
                return dates.length > 0 ? dates.some(d => isDateInFilter(d, selectedMonth)) : false;
            });
    }, [allAssignments, selectedMonth]);`;

if (code.includes(t2)) {
    code = code.replace(t2, r2);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Success2");
} else {
    console.log("Not found2");
}
