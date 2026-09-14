const fs = require('fs');

let storageCode = fs.readFileSync('services/storageService.ts', 'utf-8');

const target = `    if (count === 0) {
        console.warn(\`StorageService: Delete attempted for ID \${id} but no record was affected.\`);
        // Don't throw here if we just want to be silent if already deleted, 
        // but the user said it "doesn't work", so maybe it was failing type check.
    }`;

const replacement = `    if (count === 0) {
        console.warn(\`StorageService: Delete attempted for ID \${id} but no record was affected.\`);
        throw new Error("Could not delete. It may have already been deleted, or your database permissions (RLS) blocked the action. Please click 'SQL Fix' in the Admin panel to update your database permissions.");
    }`;

if (storageCode.includes(target)) {
    storageCode = storageCode.replace(target, replacement);
    fs.writeFileSync('services/storageService.ts', storageCode);
    console.log("Updated storageService.ts to throw on count 0");
} else {
    console.log("Could not find the target code in storageService.ts");
}
