const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

// Fix isDateInFilter
const oldIsDateInFilter = `export const isDateInFilter = (dateStr: string, filterStr: string) => {
    if (!dateStr || !filterStr || filterStr === 'all') return false;
    if (String(dateStr).startsWith(filterStr)) return true;
    try {
        const d = new Date(dateStr);
        if (!isNaN(d.getTime())) {
            const m = \`\${d.getFullYear()}-\${String(d.getMonth() + 1).padStart(2, '0')}\`;
            const y = \`\${d.getFullYear()}\`;
            return m === filterStr || y === filterStr;
        }
    } catch(e) {}
    return false;
};`;

const newIsDateInFilter = `export const isDateInFilter = (dateStr: string, filterStr: string) => {
    if (!dateStr || !filterStr || filterStr === 'all') return false;
    if (String(dateStr).startsWith(filterStr)) return true;
    
    // Safely extract YYYY-MM without timezone conversion issues
    const match = String(dateStr).match(/^(\\d{4})-(\\d{2})/);
    if (match) {
        const m = \`\${match[1]}-\${match[2]}\`;
        const y = match[1];
        return m === filterStr || y === filterStr;
    }
    
    return false;
};`;

if (code.includes(oldIsDateInFilter)) {
    code = code.replace(oldIsDateInFilter, newIsDateInFilter);
    console.log('Fixed isDateInFilter');
} else {
    console.log('Could not find isDateInFilter block');
}

// Fix months.add loop logic in AccountsDashboard
const oldExtract = `                dates.forEach(date => {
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

const newExtract = `                dates.forEach(date => {
                    if (date) {
                        const monthMatch = String(date).match(/^(\\d{4})-(\\d{2})/);
                        if (monthMatch) {
                            months.add(\`\${monthMatch[1]}-\${monthMatch[2]}\`);
                            years.add(monthMatch[1]);
                        }
                    }
                });`;

if (code.includes(oldExtract)) {
    // Replace all occurrences
    code = code.split(oldExtract).join(newExtract);
    console.log('Fixed months extraction loop');
} else {
    console.log('Could not find months extraction loop');
}

fs.writeFileSync('src/BookingApp.tsx', code);
