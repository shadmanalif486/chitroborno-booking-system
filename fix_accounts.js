const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const target = `    const filteredBookings = useMemo(() => {
        return selectedMonth === 'all' 
             ? allBookings 
             : allBookings.filter(b => {
                const dates = [b.bookingDate, b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                if (dates.length === 0 && b.submissionDate) dates.push(b.submissionDate);
                return dates.some(date => date && date.startsWith(selectedMonth));
            });
    }, [allBookings, selectedMonth]);

    const filteredAssignments = useMemo(() => {
        return selectedMonth === 'all'
            ? allAssignments
            : allAssignments.filter(a => {
                const dates = [a.eventDate].filter(Boolean);
                if (a.eventSchedule && a.eventSchedule.length > 0) {
                    a.eventSchedule.forEach(s => {
                        if (s.date) dates.push(s.date);
                    });
                }
                return dates.some(date => date && date.startsWith(selectedMonth));
            });
    }, [allAssignments, selectedMonth]);`;

const replacement = `    const filteredBookings = useMemo(() => {
        return selectedMonth === 'all' 
             ? allBookings 
             : allBookings.filter(b => {
                const dates = [b.bookingDate, b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean).sort();
                const primaryDate = dates.length > 0 ? dates[0] : (b.submissionDate || '');
                return primaryDate.startsWith(selectedMonth);
            });
    }, [allBookings, selectedMonth]);

    const filteredAssignments = useMemo(() => {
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

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Success!");
} else {
    console.log("Target not found!");
}
