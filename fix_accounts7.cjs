const fs = require('fs');
let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const isDateInFilterCode = `
export const isDateInFilter = (dateStr: string, filterStr: string) => {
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
};
`;

// Insert after imports if not already there
if (!code.includes('export const isDateInFilter')) {
    code = code.replace('import React', isDateInFilterCode + '\nimport React');
}

// Remove local definitions of isDateInFilter
const localDef = `    const isDateInFilter = (dateStr: string, filterStr: string) => {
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
    };`;
code = code.replace(localDef, '');

const t1 = `            return dates.some(date => date && date.startsWith(selectedFilter));`;
const r1 = `            return dates.some(date => date && isDateInFilter(date, selectedFilter));`;

let count = 0;
while (code.includes(t1)) {
    code = code.replace(t1, r1);
    count++;
}

fs.writeFileSync('src/BookingApp.tsx', code);
console.log("Success4, replaced startsWith " + count + " times");

