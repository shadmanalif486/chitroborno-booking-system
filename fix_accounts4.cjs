const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const target = `    const filteredBookings = useMemo(() => {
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

const repl = `    const isDateInFilter = (dateStr: string, filterStr: string) => {
        if (!dateStr || !filterStr || filterStr === 'all') return false;
        if (dateStr.startsWith(filterStr)) return true;
        try {
            const d = new Date(dateStr);
            if (!isNaN(d.getTime())) {
                const m = \`\${d.getFullYear()}-\${String(d.getMonth() + 1).padStart(2, '0')}\`;
                const y = \`\${d.getFullYear()}\`;
                return m === filterStr || y === filterStr;
            }
        } catch(e) {}
        return false;
    };

    const filteredBookings = useMemo(() => {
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

if (code.includes(target)) {
    code = code.replace(target, repl);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Success");
} else {
    console.log("Not found");
}
