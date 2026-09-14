const fs = require('fs');

let code = fs.readFileSync('components/BookingForm.tsx', 'utf-8');

const uiTarget = `<div className="bg-purple-50 p-4 rounded-md border border-purple-100">
            <div className="flex items-center gap-2">
                <input 
                    type="checkbox" 
                    id="instantPhotoDelivery" 
                    checked={formData.instantPhotoDelivery} 
                    onChange={handleInstantDeliveryChange}
                    className="w-5 h-5 text-purple-600 rounded focus:ring-purple-500"
                />
                <label htmlFor="instantPhotoDelivery" className="font-bold text-gray-800 cursor-pointer select-none">
                    ইন্সট্যান্ট ফটো ডেলিভারি (অতিরিক্ত ৳২০০০)
                </label>
            </div>
            <p className="text-xs text-gray-500 mt-1 ml-8">জরুরী ছবি ডেলিভারি চাইলে এই বক্সে টিক দিন। মোট মূল্যের সাথে অতিরিক্ত ৳২০০০ যোগ হবে।</p>
        </div>`;

const uiReplace = `<div className="flex flex-col gap-4">
            <div className="bg-purple-50 p-4 rounded-md border border-purple-100">
                <div className="flex items-center gap-2">
                    <input 
                        type="checkbox" 
                        id="instantPhotoDelivery" 
                        checked={formData.instantPhotoDelivery} 
                        onChange={handleInstantDeliveryChange}
                        className="w-5 h-5 text-purple-600 rounded focus:ring-purple-500"
                    />
                    <label htmlFor="instantPhotoDelivery" className="font-bold text-gray-800 cursor-pointer select-none">
                        ইন্সট্যান্ট ফটো ডেলিভারি (অতিরিক্ত ৳২০০০)
                    </label>
                </div>
                <p className="text-xs text-gray-500 mt-1 ml-8">জরুরী ছবি ডেলিভারি চাইলে এই বক্সে টিক দিন। মোট মূল্যের সাথে অতিরিক্ত ৳২০০০ যোগ হবে।</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-blue-50 p-4 rounded-md border border-blue-100">
                    <div className="flex items-center gap-2">
                        <input 
                            type="checkbox" 
                            id="needsAlbum" 
                            checked={formData.needsAlbum} 
                            onChange={e => setFormData(prev => ({ ...prev, needsAlbum: e.target.checked }))}
                            className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                        />
                        <label htmlFor="needsAlbum" className="font-bold text-gray-800 cursor-pointer select-none">
                            Photo Album Included
                        </label>
                    </div>
                </div>

                <div className="bg-blue-50 p-4 rounded-md border border-blue-100">
                    <div className="flex items-center gap-2">
                        <input 
                            type="checkbox" 
                            id="needsPendrive" 
                            checked={formData.needsPendrive} 
                            onChange={e => setFormData(prev => ({ ...prev, needsPendrive: e.target.checked }))}
                            className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                        />
                        <label htmlFor="needsPendrive" className="font-bold text-gray-800 cursor-pointer select-none">
                            Pen Drive Delivery Included
                        </label>
                    </div>
                </div>
            </div>
        </div>`;

if (code.includes(uiTarget)) {
    code = code.replace(uiTarget, uiReplace);
    fs.writeFileSync('components/BookingForm.tsx', code);
    console.log("Updated components/BookingForm.tsx");
} else {
    console.log("Could not find the target string.");
    // try to regex replace it
    const backupTarget = code.match(/<div className="bg-purple-50[\s\S]*?যোগ হবে।<\/p>\s*<\/div>/)[0];
    if (backupTarget) {
        code = code.replace(backupTarget, uiReplace);
        fs.writeFileSync('components/BookingForm.tsx', code);
        console.log("Updated components/BookingForm.tsx via regex fallback");
    }
}
