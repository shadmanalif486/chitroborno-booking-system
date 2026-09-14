const fs = require('fs');

let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

// Update initial state
const stateTarget = `  const [newAssignment, setNewAssignment] = useState<Partial<WorkerAssignment>>({
      eventTitle: '',
      eventDate: booking.bookingDate || '',
      paymentAmount: 0
  });`;
  
const stateReplacement = `  const [newAssignment, setNewAssignment] = useState<Partial<WorkerAssignment>>({
      eventTitle: '',
      eventDate: booking.bookingDate || '',
      eventSchedule: [],
      paymentAmount: 0
  });`;

if (code.includes(stateTarget)) {
    code = code.replace(stateTarget, stateReplacement);
}

// Update the reset on save
const resetTarget = `setNewAssignment({ eventTitle: '', eventDate: booking.bookingDate || '', paymentAmount: 0 });`;
const resetReplacement = `setNewAssignment({ eventTitle: '', eventDate: booking.bookingDate || '', eventSchedule: [], paymentAmount: 0 });`;
if (code.includes(resetTarget)) {
    code = code.replace(resetTarget, resetReplacement);
}

// Update the form fields UI
const uiTarget = `                                      <div>
                                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Event Date *</label>
                                          <input 
                                              type="date" 
                                              className="w-full border p-2 rounded"
                                              value={newAssignment.eventDate || ''}
                                              onChange={e => setNewAssignment({...newAssignment, eventDate: e.target.value})}
                                          />
                                      </div>
                                      <div>
                                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Payment Amount (TK)</label>`;

const uiReplacement = `                                      <div className="md:col-span-2">
                                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Event Dates *</label>
                                          <div className="flex items-center gap-2 mb-2">
                                              <input 
                                                  type="date" 
                                                  className="w-full border p-2 rounded"
                                                  value={newAssignment.eventDate || ''}
                                                  onChange={e => setNewAssignment({...newAssignment, eventDate: e.target.value})}
                                              />
                                              <button type="button" onClick={() => setNewAssignment({...newAssignment, eventSchedule: [...(newAssignment.eventSchedule || []), {date: '', subject: ''}]})} className="bg-gray-200 px-3 py-2 rounded font-bold text-gray-700 hover:bg-gray-300">+</button>
                                          </div>
                                          {newAssignment.eventSchedule?.map((schedule, idx) => (
                                              <div key={idx} className="flex items-center gap-2 mb-2">
                                                  <input 
                                                      type="text"
                                                      placeholder="Subject (e.g. Holud)"
                                                      className="w-1/3 border p-2 rounded text-sm"
                                                      value={schedule.subject}
                                                      onChange={e => {
                                                          const newSchedule = [...(newAssignment.eventSchedule || [])];
                                                          newSchedule[idx] = { ...newSchedule[idx], subject: e.target.value };
                                                          setNewAssignment({...newAssignment, eventSchedule: newSchedule});
                                                      }}
                                                  />
                                                  <input 
                                                      type="date" 
                                                      className="w-full border p-2 rounded"
                                                      value={schedule.date}
                                                      onChange={e => {
                                                          const newSchedule = [...(newAssignment.eventSchedule || [])];
                                                          newSchedule[idx] = { ...newSchedule[idx], date: e.target.value };
                                                          setNewAssignment({...newAssignment, eventSchedule: newSchedule});
                                                      }}
                                                  />
                                                  <button type="button" onClick={() => {
                                                      const newSchedule = (newAssignment.eventSchedule || []).filter((_, i) => i !== idx);
                                                      setNewAssignment({...newAssignment, eventSchedule: newSchedule});
                                                  }} className="bg-red-100 px-3 py-2 rounded font-bold text-red-600 hover:bg-red-200">-</button>
                                              </div>
                                          ))}
                                      </div>
                                      <div>
                                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Payment Amount (TK)</label>`;

if (code.includes(uiTarget)) {
    code = code.replace(uiTarget, uiReplacement);
} else {
    console.log("UI Target not found!");
}

fs.writeFileSync('src/BookingApp.tsx', code);
console.log("Update applied.");
