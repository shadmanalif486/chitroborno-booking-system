const fs = require('fs');

let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const target = `                                                      <div>
                                                          <p className="text-[10px] text-gray-400 font-bold uppercase">Date</p>
                                                          <p className="text-sm font-semibold">{a.eventDate}</p>
                                                      </div>`;

const replacement = `                                                      <div>
                                                          <p className="text-[10px] text-gray-400 font-bold uppercase">Date</p>
                                                          <p className="text-sm font-semibold">{a.eventDate}</p>
                                                          {a.eventSchedule && a.eventSchedule.filter(s => s.date).map((s, idx) => (
                                                              <p key={idx} className="text-sm font-semibold text-gray-600">
                                                                  {s.subject ? s.subject + ': ' : ''}{s.date}
                                                              </p>
                                                          ))}
                                                      </div>`;

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Update applied to date view.");
} else {
    console.log("Could not find the target to replace in date view.");
}
