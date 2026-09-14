const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const target1 = `            bookings.forEach(b => {
                const dates = [b.bookingDate, b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                if (dates.length === 0 && b.submissionDate) dates.push(b.submissionDate);
                
                dates.forEach(date => {`;

const repl1 = `            bookings.forEach(b => {
                // EXCLUDE bookingDate to sync with calendar event dates
                const eventDates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                const dates = eventDates.length > 0 ? eventDates : [b.bookingDate, b.submissionDate].filter(Boolean);
                
                dates.forEach(date => {`;

const target2 = `    const filteredBookings = useMemo(() => {
        return selectedMonth === 'all' 
             ? allBookings 
             : allBookings.filter(b => {
                const dates = [b.bookingDate, b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean).sort();
                const primaryDate = dates.length > 0 ? dates[0] : (b.submissionDate || '');
                return primaryDate.startsWith(selectedMonth);
            });
    }, [allBookings, selectedMonth]);`;

const repl2 = `    const filteredBookings = useMemo(() => {
        return selectedMonth === 'all' 
             ? allBookings 
             : allBookings.filter(b => {
                const eventDates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean).sort();
                const primaryDate = eventDates.length > 0 ? eventDates[0] : (b.bookingDate || b.submissionDate || '');
                return primaryDate.startsWith(selectedMonth);
            });
    }, [allBookings, selectedMonth]);`;

if (code.includes(target1) && code.includes(target2)) {
    code = code.replace(target1, repl1);
    code = code.replace(target2, repl2);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Fixed!");
} else {
    console.log("Target not found!");
}
