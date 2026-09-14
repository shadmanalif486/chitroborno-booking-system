const fs = require('fs');

let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const targetFunc = `  const handleAssignWorker = async () => {
    if (!newAssignment.workerId || !newAssignment.eventTitle || !newAssignment.eventDate) return alert("Fill all required fields");
    setLoading(true);
    try {
        await StorageService.saveAssignment({
           ...newAssignment,
           id: Date.now().toString(),
           bookingId: String(booking.id),
           status: 'assigned',
           paidAmount: 0,
           fileStatus: 'pending'
        } as WorkerAssignment);`;

const replaceFunc = `  const handleAssignWorker = async () => {
    if (!newAssignment.workerId || !newAssignment.eventTitle || !newAssignment.eventDate) return alert("Fill all required fields");
    setLoading(true);
    try {
        await StorageService.saveAssignment({
           ...newAssignment,
           id: newAssignment.id || Date.now().toString(),
           bookingId: String(booking.id),
           status: newAssignment.status || 'assigned',
           paidAmount: newAssignment.paidAmount || 0,
           fileStatus: newAssignment.fileStatus || 'pending'
        } as WorkerAssignment);`;

if (code.includes(targetFunc)) {
    code = code.replace(targetFunc, replaceFunc);
}

const targetUI = `                                                      <div className="flex flex-col items-end gap-1">
                                                          <span className="bg-yellow-100 text-yellow-800 text-[10px] px-2 py-0.5 rounded font-bold uppercase">{a.status}</span>
                                                          <button onClick={() => handleDeleteAssignment(a.id)} className="text-red-500 hover:text-red-700 text-xs font-bold" disabled={loading}>
                                                              <Trash2 size={12} className="inline mr-1"/>Delete
                                                          </button>
                                                      </div>`;

const replaceUI = `                                                      <div className="flex flex-col items-end gap-1">
                                                          <span className="bg-yellow-100 text-yellow-800 text-[10px] px-2 py-0.5 rounded font-bold uppercase">{a.status}</span>
                                                          <div className="flex gap-3">
                                                              <button onClick={() => { setNewAssignment(a); setShowWorkerForm(true); }} className="text-blue-500 hover:text-blue-700 text-xs font-bold" disabled={loading}>
                                                                  Edit
                                                              </button>
                                                              <button onClick={() => handleDeleteAssignment(a.id)} className="text-red-500 hover:text-red-700 text-xs font-bold" disabled={loading}>
                                                                  Delete
                                                              </button>
                                                          </div>
                                                      </div>`;

if (code.includes(targetUI)) {
    code = code.replace(targetUI, replaceUI);
} else {
    console.log("Could not find UI target.");
}

const targetButtonLabel = `{showWorkerForm ? 'Cancel' : '+ Assign Worker'}`;
const replaceButtonLabel = `{showWorkerForm ? 'Cancel' : (newAssignment.id ? 'Edit Worker' : '+ Assign Worker')}`;

if (code.includes(targetButtonLabel)) {
    code = code.replace(targetButtonLabel, replaceButtonLabel);
}

// Ensure the form gets cleared properly when Cancel is clicked
const targetCancelBtn = `<button onClick={() => setShowWorkerForm(!showWorkerForm)} className="bg-black text-white px-3 py-1 rounded text-sm hover:bg-gray-800">`;
const replaceCancelBtn = `<button onClick={() => { 
                                      if (showWorkerForm) setNewAssignment({ eventTitle: '', eventDate: booking.bookingDate || '', eventSchedule: [], paymentAmount: 0 }); 
                                      setShowWorkerForm(!showWorkerForm); 
                                  }} className="bg-black text-white px-3 py-1 rounded text-sm hover:bg-gray-800">`;

if (code.includes(targetCancelBtn)) {
    code = code.replace(targetCancelBtn, replaceCancelBtn);
}


fs.writeFileSync('src/BookingApp.tsx', code);
console.log("Updated BookingApp.tsx with Edit functionality.");
