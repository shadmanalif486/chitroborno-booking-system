const fs = require('fs');

let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const target = `                              ) : (
                                  <p className="text-gray-500 text-sm italic">No workers assigned to this booking yet.</p>
                              )}
                          </div>
                      )}`;

const replace = `                              ) : (
                                  <p className="text-gray-500 text-sm italic">No workers assigned to this booking yet.</p>
                              )}
                              
                              <div className="mt-6 bg-green-50 p-4 rounded-lg border border-green-200">
                                  <h4 className="font-bold text-green-800 mb-3 border-b border-green-200 pb-2">Accounts & Profit Summary</h4>
                                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                      <div>
                                          <p className="text-xs text-gray-500 font-bold uppercase">Total Contract</p>
                                          <p className="text-lg font-bold text-gray-800">৳{(Number(totalPrice) || 0).toLocaleString()}</p>
                                      </div>
                                      <div>
                                          <p className="text-xs text-gray-500 font-bold uppercase">Total Worker Costs</p>
                                          <p className="text-lg font-bold text-red-600">৳{assignments.reduce((sum, a) => sum + (Number(a.paymentAmount) || 0), 0).toLocaleString()}</p>
                                      </div>
                                      <div>
                                          <p className="text-xs text-gray-500 font-bold uppercase">Net Profit</p>
                                          <p className="text-xl font-black text-green-700">৳{((Number(totalPrice) || 0) - assignments.reduce((sum, a) => sum + (Number(a.paymentAmount) || 0), 0)).toLocaleString()}</p>
                                      </div>
                                  </div>
                              </div>
                          </div>
                      )}`;

if (code.includes(target)) {
    code = code.replace(target, replace);
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Profit section added.");
} else {
    console.log("Target not found.");
}
