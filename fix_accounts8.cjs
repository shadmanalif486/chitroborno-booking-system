const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const t = `    const filteredBookings = useMemo(() => {
        return selectedMonth === 'all' 
            ? allBookings 
            : allBookings.filter(b => {
                const eventDates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                if (eventDates.length > 0) {
                    return eventDates.some(d => isDateInFilter(d, selectedMonth));
                }
                const fallbackDate = b.bookingDate || b.submissionDate || '';
                return isDateInFilter(fallbackDate, selectedMonth);
            });
    }, [allBookings, selectedMonth]);`;

const r = `    const filteredBookings = useMemo(() => {
        const result = selectedMonth === 'all' 
            ? allBookings 
            : allBookings.filter(b => {
                const eventDates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                if (eventDates.length > 0) {
                    return eventDates.some(d => isDateInFilter(d, selectedMonth));
                }
                const fallbackDate = b.bookingDate || b.submissionDate || '';
                return isDateInFilter(fallbackDate, selectedMonth);
            });
        console.log("filteredBookings:", result.length, "for month:", selectedMonth, result);
        return result;
    }, [allBookings, selectedMonth]);`;

if (code.includes(t)) {
    code = code.replace(t, r);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Injected log for filteredBookings");
} else {
    console.log("Could not find filteredBookings block");
}
