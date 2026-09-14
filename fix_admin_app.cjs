const fs = require('fs');

let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

// Add states
const stateTarget = `  const [instantPhotoDelivery, setInstantPhotoDelivery] = useState(booking.instantPhotoDelivery || false);`;
const stateReplace = `  const [instantPhotoDelivery, setInstantPhotoDelivery] = useState(booking.instantPhotoDelivery || false);
  const [needsAlbum, setNeedsAlbum] = useState(booking.needsAlbum || false);
  const [needsPendrive, setNeedsPendrive] = useState(booking.needsPendrive || false);`;
if (code.includes(stateTarget)) {
    code = code.replace(stateTarget, stateReplace);
}

// Reset states on booking change
const resetTarget = `    setInstantPhotoDelivery(booking.instantPhotoDelivery || false);`;
const resetReplace = `    setInstantPhotoDelivery(booking.instantPhotoDelivery || false);
    setNeedsAlbum(booking.needsAlbum || false);
    setNeedsPendrive(booking.needsPendrive || false);`;
if (code.includes(resetTarget)) {
    code = code.replace(resetTarget, resetReplace);
}

// getFullPayload
const payloadTarget = `      instantPhotoDelivery`;
const payloadReplace = `      instantPhotoDelivery,
      needsAlbum,
      needsPendrive`;
if (code.includes(payloadTarget) && !code.includes('needsAlbum,')) {
    code = code.replace(payloadTarget, payloadReplace);
}

// UI Checkboxes in edit mode
const uiTarget = `                          {readOnly ? (
                              instantPhotoDelivery && (
                                  <div className="mt-2 bg-purple-100 text-purple-800 p-2 rounded text-xs font-bold flex items-center gap-2">
                                      <Zap size={14}/> Instant Photo Delivery Included
                                  </div>
                              )
                          ) : (
                              <label className="flex items-center gap-2 mt-3 cursor-pointer p-2 bg-purple-50 rounded border border-purple-100">
                                  <input type="checkbox" checked={instantPhotoDelivery} onChange={e => setInstantPhotoDelivery(e.target.checked)} className="accent-purple-600 w-4 h-4" />
                                  <span className="text-xs font-bold text-purple-800 flex items-center gap-1"><Zap size={14}/> Instant Photo Delivery</span>
                              </label>
                          )}`;

const uiReplace = `                          {readOnly ? (
                              <div className="mt-2 flex flex-wrap gap-2">
                                  {instantPhotoDelivery && <div className="bg-purple-100 text-purple-800 p-2 rounded text-xs font-bold flex items-center gap-2"><Zap size={14}/> Instant Photo Delivery Included</div>}
                                  {needsAlbum && <div className="bg-blue-100 text-blue-800 p-2 rounded text-xs font-bold">Album Included</div>}
                                  {needsPendrive && <div className="bg-blue-100 text-blue-800 p-2 rounded text-xs font-bold">Pen Drive Included</div>}
                              </div>
                          ) : (
                              <div className="mt-3 flex flex-col gap-2">
                                  <label className="flex items-center gap-2 cursor-pointer p-2 bg-purple-50 rounded border border-purple-100 w-fit">
                                      <input type="checkbox" checked={instantPhotoDelivery} onChange={e => setInstantPhotoDelivery(e.target.checked)} className="accent-purple-600 w-4 h-4" />
                                      <span className="text-xs font-bold text-purple-800 flex items-center gap-1"><Zap size={14}/> Instant Photo Delivery</span>
                                  </label>
                                  <label className="flex items-center gap-2 cursor-pointer p-2 bg-blue-50 rounded border border-blue-100 w-fit">
                                      <input type="checkbox" checked={needsAlbum} onChange={e => setNeedsAlbum(e.target.checked)} className="accent-blue-600 w-4 h-4" />
                                      <span className="text-xs font-bold text-blue-800 flex items-center gap-1">Include Album</span>
                                  </label>
                                  <label className="flex items-center gap-2 cursor-pointer p-2 bg-blue-50 rounded border border-blue-100 w-fit">
                                      <input type="checkbox" checked={needsPendrive} onChange={e => setNeedsPendrive(e.target.checked)} className="accent-blue-600 w-4 h-4" />
                                      <span className="text-xs font-bold text-blue-800 flex items-center gap-1">Include Pen Drive</span>
                                  </label>
                              </div>
                          )}`;

if (code.includes(uiTarget)) {
    code = code.replace(uiTarget, uiReplace);
}

fs.writeFileSync('src/BookingApp.tsx', code);
console.log("Admin app updated.");
