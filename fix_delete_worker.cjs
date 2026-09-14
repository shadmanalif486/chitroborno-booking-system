const fs = require('fs');

let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const targetFunc = `  const handleAssignWorker = async () => {`;
const insertFunc = `  const handleDeleteAssignment = async (id: string) => {
    if (!confirm("Are you sure you want to delete this assignment?")) return;
    setLoading(true);
    try {
        await StorageService.deleteAssignment(id);
        const assigns = await StorageService.fetchAssignments();
        setAssignments(assigns.filter(a => String(a.bookingId) === String(booking.id)));
    } catch(e) {
        console.error(e);
        alert("Failed to delete assignment");
    }
    setLoading(false);
  };

  const handleAssignWorker = async () => {`;

if (!code.includes('handleDeleteAssignment')) {
    code = code.replace(targetFunc, insertFunc);
}

const targetUI = `<span className="bg-yellow-100 text-yellow-800 text-[10px] px-2 py-0.5 rounded font-bold uppercase">{a.status}</span>`;
const insertUI = `<div className="flex flex-col items-end gap-1">
                                                          <span className="bg-yellow-100 text-yellow-800 text-[10px] px-2 py-0.5 rounded font-bold uppercase">{a.status}</span>
                                                          <button onClick={() => handleDeleteAssignment(a.id)} className="text-red-500 hover:text-red-700 text-xs font-bold" disabled={loading}>
                                                              <Trash2 size={12} className="inline mr-1"/>Delete
                                                          </button>
                                                      </div>`;

if (!code.includes('handleDeleteAssignment(a.id)')) {
    code = code.replace(targetUI, insertUI);
}

fs.writeFileSync('src/BookingApp.tsx', code);
console.log("Updated BookingApp.tsx");
