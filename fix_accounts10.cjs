const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const target = `    const filteredBookings = useMemo(() => {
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

const replacement = `    const filteredBookings = useMemo(() => {
        return selectedMonth === 'all' 
            ? allBookings 
            : allBookings.filter(b => {
                const eventDates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                // Assign to the first valid event date to prevent double counting across months
                // and to strictly align with event dates (not booking dates)
                if (eventDates.length > 0) {
                    return isDateInFilter(eventDates[0], selectedMonth);
                }
                return false; // If no event dates, it doesn't belong to any specific month's accounts
            });
    }, [allBookings, selectedMonth]);`;

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Updated filteredBookings in AccountsDashboard");
} else {
    console.log("Could not find filteredBookings block in AccountsDashboard");
}
