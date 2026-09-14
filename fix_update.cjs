const fs = require('fs');
let code = fs.readFileSync('services/storageService.ts', 'utf-8');

const target = `  updateAssignment: async (assignment: WorkerAssignment) => {
    if (!assignment.id) throw new Error("Cannot update assignment without ID");

    const payload = {
      event_title: assignment.eventTitle,`;

const replacement = `  updateAssignment: async (assignment: WorkerAssignment) => {
    if (!assignment.id) throw new Error("Cannot update assignment without ID");

    const payload = {
      booking_id: assignment.bookingId || null,
      event_title: assignment.eventTitle,`;

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('services/storageService.ts', code);
    console.log("Fixed updateAssignment");
} else {
    console.log("Could not find updateAssignment target");
}
