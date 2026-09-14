const fs = require('fs');

let code = fs.readFileSync('src/website/pages/Booking.tsx', 'utf-8');

// Update initial state
const stateTarget = `    droneDuration: "None",
    instantPhotoDelivery: false,`;
const stateReplace = `    droneDuration: "None",
    instantPhotoDelivery: false,
    needsAlbum: false,
    needsPendrive: false,`;

if (code.includes(stateTarget)) {
    code = code.replace(stateTarget, stateReplace);
}

// Update payload
const payloadTarget = `        instantPhotoDelivery: formData.instantPhotoDelivery,
        packageName: formData.packageName,`;
const payloadReplace = `        instantPhotoDelivery: formData.instantPhotoDelivery,
        needsAlbum: formData.needsAlbum,
        needsPendrive: formData.needsPendrive,
        packageName: formData.packageName,`;

if (code.includes(payloadTarget)) {
    code = code.replace(payloadTarget, payloadReplace);
}

// Add checkboxes to the UI
const uiTarget = `                  <div className="flex items-center">
                    <button
                      onClick={() => setFormData({ ...formData, instantPhotoDelivery: !formData.instantPhotoDelivery })}
                      className={\`w-full flex items-center justify-between p-4 rounded-xl border transition-all \${
                        formData.instantPhotoDelivery 
                          ? "border-orange-500 bg-orange-500/10" 
                          : "border-white/10 bg-zinc-900"
                      }\`}
                    >
                      <div className="flex items-center gap-3">
                        <Zap className={\`w-5 h-5 \${formData.instantPhotoDelivery ? "text-orange-500" : "text-gray-500"}\`} />
                        <span className="text-sm font-bold">Instant Photo Delivery</span>
                      </div>
                      <span className="text-xs font-black text-orange-500">+৳2,000</span>
                    </button>
                  </div>`;

const uiReplace = `                  <div className="flex flex-col gap-3">
                    <button
                      onClick={() => setFormData({ ...formData, instantPhotoDelivery: !formData.instantPhotoDelivery })}
                      className={\`w-full flex items-center justify-between p-4 rounded-xl border transition-all \${
                        formData.instantPhotoDelivery 
                          ? "border-orange-500 bg-orange-500/10" 
                          : "border-white/10 bg-zinc-900"
                      }\`}
                    >
                      <div className="flex items-center gap-3">
                        <Zap className={\`w-5 h-5 \${formData.instantPhotoDelivery ? "text-orange-500" : "text-gray-500"}\`} />
                        <span className="text-sm font-bold">Instant Photo Delivery</span>
                      </div>
                      <span className="text-xs font-black text-orange-500">+৳2,000</span>
                    </button>
                    
                    <div className="grid grid-cols-2 gap-3">
                        <button
                          onClick={() => setFormData({ ...formData, needsAlbum: !formData.needsAlbum })}
                          className={\`w-full flex items-center gap-3 p-4 rounded-xl border transition-all \${
                            formData.needsAlbum 
                              ? "border-orange-500 bg-orange-500/10" 
                              : "border-white/10 bg-zinc-900"
                          }\`}
                        >
                          <div className={\`w-5 h-5 rounded border flex items-center justify-center \${formData.needsAlbum ? "bg-orange-500 border-orange-500" : "border-gray-500"}\`}>
                            {formData.needsAlbum && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="w-3 h-3 text-white"><path d="M20 6L9 17l-5-5"/></svg>}
                          </div>
                          <span className="text-sm font-bold">Include Album</span>
                        </button>

                        <button
                          onClick={() => setFormData({ ...formData, needsPendrive: !formData.needsPendrive })}
                          className={\`w-full flex items-center gap-3 p-4 rounded-xl border transition-all \${
                            formData.needsPendrive 
                              ? "border-orange-500 bg-orange-500/10" 
                              : "border-white/10 bg-zinc-900"
                          }\`}
                        >
                          <div className={\`w-5 h-5 rounded border flex items-center justify-center \${formData.needsPendrive ? "bg-orange-500 border-orange-500" : "border-gray-500"}\`}>
                            {formData.needsPendrive && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="w-3 h-3 text-white"><path d="M20 6L9 17l-5-5"/></svg>}
                          </div>
                          <span className="text-sm font-bold">Include Pen Drive</span>
                        </button>
                    </div>
                  </div>`;

if (code.includes(uiTarget)) {
    code = code.replace(uiTarget, uiReplace);
}

// Summary Card Update
const summaryTarget = `                  {formData.instantPhotoDelivery && (
                    <div className="flex justify-between items-center text-orange-500 text-sm">
                      <span>Instant Photo Delivery</span>
                      <span>+৳2,000</span>
                    </div>
                  )}`;
const summaryReplace = `                  {formData.instantPhotoDelivery && (
                    <div className="flex justify-between items-center text-orange-500 text-sm">
                      <span>Instant Photo Delivery</span>
                      <span>+৳2,000</span>
                    </div>
                  )}
                  {formData.needsAlbum && (
                    <div className="flex justify-between items-center text-blue-400 text-sm">
                      <span>Photo Album</span>
                      <span>Included</span>
                    </div>
                  )}
                  {formData.needsPendrive && (
                    <div className="flex justify-between items-center text-blue-400 text-sm">
                      <span>Pen Drive Delivery</span>
                      <span>Included</span>
                    </div>
                  )}`;

if (code.includes(summaryTarget)) {
    code = code.replace(summaryTarget, summaryReplace);
}

fs.writeFileSync('src/website/pages/Booking.tsx', code);
console.log("User booking form updated.");
