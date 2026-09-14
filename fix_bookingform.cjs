const fs = require('fs');
let code = fs.readFileSync('components/BookingForm.tsx', 'utf-8');

// 1. Remove the booking date div
const bookingDateDiv = `        <div>
          <label className="block text-sm font-medium text-gray-700">4. বুকিং তারিখ *</label>
          <input 
            type="date" 
            name="bookingDate" 
            value={formData.bookingDate} 
            onChange={handleChange}
            readOnly={user.role !== 'admin'}
            className={\`mt-1 block w-full border border-gray-300 rounded-md p-2 \${user.role !== 'admin' ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'focus:ring-1 focus:ring-yellow-500 focus:border-yellow-500 outline-none'}\`} 
          />
          {user.role !== 'admin' && <p className="text-[10px] text-gray-400 mt-1">বুকিং করার বর্তমান তারিখটি অটোমেটিক সেট করা হয়েছে।</p>}
        </div>`;

code = code.replace(bookingDateDiv, '');

// 2. Renumber
code = code.replace('5. বরের নাম', '4. বরের নাম');
code = code.replace('6. কনের নাম', '5. কনের নাম');
code = code.replace('7. গায়ে হলুদের তারিখ', '6. গায়ে হলুদের তারিখ');
code = code.replace('8. বিয়ের তারিখ', '7. বিয়ের তারিখ');
code = code.replace('9. রিসেপশনের তারিখ', '8. রিসেপশনের তারিখ');
code = code.replace('10. অন্যান্য', '9. অন্যান্য');
code = code.replace('11. অনুষ্ঠানের স্থান', '10. অনুষ্ঠানের স্থান');
code = code.replace('12. ফটোগ্রাফার সংখ্যা', '11. ফটোগ্রাফার সংখ্যা');
code = code.replace('13. সিনেমাটোগ্রাফার সংখ্যা', '12. সিনেমাটোগ্রাফার সংখ্যা');
code = code.replace('14. ড্রোন (দিন/সংখ্যা)', '13. ড্রোন (দিন/সংখ্যা)');
code = code.replace('15. মোট মূল্য (Total Price) *', '14. মোট মূল্য (Total Price) *');
code = code.replace('16. অগ্রিম পরিশোধ (Advance) *', '15. অগ্রিম পরিশোধ (Advance) *');
code = code.replace('17. বাকি টাকা (Due)', '16. বাকি টাকা (Due)');

fs.writeFileSync('components/BookingForm.tsx', code);
console.log('Fixed components/BookingForm.tsx');
