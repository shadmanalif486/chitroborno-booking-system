const fs = require('fs');

let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const targetState = `  const [loading, setLoading] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);`;

const newStates = `  const [loading, setLoading] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // New states for Worker Assignment
  const [workers, setWorkers] = useState<User[]>([]);
  const [assignments, setAssignments] = useState<WorkerAssignment[]>([]);
  const [showWorkerForm, setShowWorkerForm] = useState(false);
  const [newAssignment, setNewAssignment] = useState<Partial<WorkerAssignment>>({
      eventTitle: '',
      eventDate: booking.bookingDate || '',
      paymentAmount: 0
  });

  useEffect(() => {
    if (!readOnly) {
       StorageService.fetchUsers().then(users => setWorkers(users.filter(u => isWorker(u.role))));
       StorageService.fetchAssignments().then(assigns => setAssignments(assigns.filter(a => String(a.bookingId) === String(booking.id))));
    }
  }, [booking.id, readOnly]);

  const handleAssignWorker = async () => {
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
        } as WorkerAssignment);
        const assigns = await StorageService.fetchAssignments();
        setAssignments(assigns.filter(a => String(a.bookingId) === String(booking.id)));
        setShowWorkerForm(false);
        setNewAssignment({ eventTitle: '', eventDate: booking.bookingDate || '', paymentAmount: 0 });
    } catch(e) {
        console.error(e);
        alert("Failed to assign worker");
    }
    setLoading(false);
  };`;

if (!code.includes('handleAssignWorker')) {
    code = code.replace(targetState, newStates);
}

const targetUI = `                  </div>
              </div>
          </div>
      </div>,
      document.body
    );`;

const newUI = `
                      {/* ASSIGNED WORKERS SECTION (ADMIN ONLY) */}
                      {!readOnly && (
                          <div className="mt-8 border-t pt-6">
                              <div className="flex justify-between items-center mb-4">
                                  <h3 className="text-xl font-bold">Assigned Workers</h3>
                                  <button onClick={() => setShowWorkerForm(!showWorkerForm)} className="bg-black text-white px-3 py-1 rounded text-sm hover:bg-gray-800">
                                      {showWorkerForm ? 'Cancel' : '+ Assign Worker'}
                                  </button>
                              </div>

                              {showWorkerForm && (
                                  <div className="bg-gray-100 p-4 rounded-lg mb-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                      <div>
                                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Select Worker *</label>
                                          <select 
                                              className="w-full border p-2 rounded"
                                              value={newAssignment.workerId || ''}
                                              onChange={e => setNewAssignment({...newAssignment, workerId: e.target.value})}
                                          >
                                              <option value="">-- Select Worker --</option>
                                              {workers.map(w => <option key={w.id} value={w.id}>{w.name} ({w.role})</option>)}
                                          </select>
                                      </div>
                                      <div>
                                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Event Title *</label>
                                          <input 
                                              type="text" 
                                              placeholder="e.g. Wedding Photography" 
                                              className="w-full border p-2 rounded"
                                              value={newAssignment.eventTitle || ''}
                                              onChange={e => setNewAssignment({...newAssignment, eventTitle: e.target.value})}
                                          />
                                      </div>
                                      <div>
                                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Event Date *</label>
                                          <input 
                                              type="date" 
                                              className="w-full border p-2 rounded"
                                              value={newAssignment.eventDate || ''}
                                              onChange={e => setNewAssignment({...newAssignment, eventDate: e.target.value})}
                                          />
                                      </div>
                                      <div>
                                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Payment Amount (TK)</label>
                                          <input 
                                              type="number" 
                                              className="w-full border p-2 rounded"
                                              value={newAssignment.paymentAmount || ''}
                                              onChange={e => setNewAssignment({...newAssignment, paymentAmount: Number(e.target.value)})}
                                          />
                                      </div>
                                      <div className="md:col-span-2 lg:col-span-4 text-right">
                                          <button 
                                            onClick={handleAssignWorker}
                                            disabled={loading}
                                            className="bg-green-600 text-white px-6 py-2 rounded font-bold hover:bg-green-700 disabled:opacity-50"
                                          >
                                              Save Assignment
                                          </button>
                                      </div>
                                  </div>
                              )}

                              {assignments.length > 0 ? (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      {assignments.map(a => {
                                          const worker = workers.find(w => w.id === a.workerId);
                                          return (
                                              <div key={a.id} className="border p-3 rounded bg-white shadow-sm flex flex-col gap-2">
                                                  <div className="flex justify-between items-start">
                                                      <div>
                                                          <p className="font-bold">{worker ? worker.name : 'Unknown Worker'}</p>
                                                          <p className="text-xs text-gray-500">{worker ? worker.role : ''}</p>
                                                      </div>
                                                      <span className="bg-yellow-100 text-yellow-800 text-[10px] px-2 py-0.5 rounded font-bold uppercase">{a.status}</span>
                                                  </div>
                                                  <div className="grid grid-cols-2 gap-2 mt-2">
                                                      <div>
                                                          <p className="text-[10px] text-gray-400 font-bold uppercase">Event</p>
                                                          <p className="text-sm font-semibold">{a.eventTitle}</p>
                                                      </div>
                                                      <div>
                                                          <p className="text-[10px] text-gray-400 font-bold uppercase">Date</p>
                                                          <p className="text-sm font-semibold">{a.eventDate}</p>
                                                      </div>
                                                      <div>
                                                          <p className="text-[10px] text-gray-400 font-bold uppercase">Payment</p>
                                                          <p className="text-sm font-semibold text-green-600">৳{a.paymentAmount}</p>
                                                      </div>
                                                  </div>
                                              </div>
                                          )
                                      })}
                                  </div>
                              ) : (
                                  <p className="text-gray-500 text-sm italic">No workers assigned to this booking yet.</p>
                              )}
                          </div>
                      )}
                  </div>
              </div>
          </div>
      </div>,
      document.body
    );`;

if (!code.includes('ASSIGNED WORKERS SECTION')) {
    code = code.replace(targetUI, newUI);
}

fs.writeFileSync('src/BookingApp.tsx', code);
console.log("Updated BookingDetailsModal");
