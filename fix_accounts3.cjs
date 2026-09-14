const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const t1 = `    const filteredBookings = useMemo(() => {
        return selectedMonth === 'all' 
            ? allBookings 
            : allBookings.filter(b => {
                const eventDates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean).sort();
                const primaryDate = eventDates.length > 0 ? eventDates[0] : (b.bookingDate || b.submissionDate || '');
                return primaryDate.startsWith(selectedMonth);
            });
    }, [allBookings, selectedMonth]);`;

const r1 = `    const filteredBookings = useMemo(() => {
        return selectedMonth === 'all' 
            ? allBookings 
            : allBookings.filter(b => {
                const eventDates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                if (eventDates.length > 0) {
                    return eventDates.some(d => d.startsWith(selectedMonth));
                }
                const fallbackDate = b.bookingDate || b.submissionDate || '';
                return fallbackDate.startsWith(selectedMonth);
            });
    }, [allBookings, selectedMonth]);`;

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
                dates.sort();
                const primaryDate = dates.length > 0 ? dates[0] : '';
                return primaryDate.startsWith(selectedMonth);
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
                return dates.length > 0 ? dates.some(d => d.startsWith(selectedMonth)) : false;
            });
    }, [allAssignments, selectedMonth]);`;

if (code.includes(t1) && code.includes(t2)) {
    code = code.replace(t1, r1);
    code = code.replace(t2, r2);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Success");
} else {
    console.log("Not found");
    if (!code.includes(t1)) console.log("t1 not found");
    if (!code.includes(t2)) console.log("t2 not found");
}
