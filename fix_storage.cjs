const fs = require('fs');

let code = fs.readFileSync('services/storageService.ts', 'utf-8');

// Update mapBooking
const targetMap = `    isPublic: b.is_public !== false,
    coverPhotoUrl: b.cover_photo_url`;
const replaceMap = `    isPublic: b.is_public !== false,
    coverPhotoUrl: b.cover_photo_url,
    needsAlbum: b.needs_album || false,
    needsPendrive: b.needs_pendrive || false`;

if (code.includes(targetMap)) {
    code = code.replace(targetMap, replaceMap);
}

// Update saveBooking payload
const targetPayload = `      package_name: toNullable(booking.packageName),
      is_public: booking.isPublic !== false,
      cover_photo_url: toNullable(booking.coverPhotoUrl)
    };`;
const replacePayload = `      package_name: toNullable(booking.packageName),
      is_public: booking.isPublic !== false,
      cover_photo_url: toNullable(booking.coverPhotoUrl),
      needs_album: booking.needsAlbum || false,
      needs_pendrive: booking.needsPendrive || false
    };`;

if (code.includes(targetPayload)) {
    code = code.replace(targetPayload, replacePayload);
}

// Ensure the undefined_column error is caught so it doesn't just crash without prompting SQL Fix
const targetCatch = `if (error && (error.code === '42P01' || (error.message && error.message.includes('relation "bookings" does not exist')))) {`;
const replaceCatch = `if (error && (error.code === '42P01' || error.code === '42703' || (error.message && (error.message.includes('relation "bookings" does not exist') || error.message.includes('column'))))) {`;

if (code.includes(targetCatch)) {
    code = code.replace(targetCatch, replaceCatch);
}

fs.writeFileSync('services/storageService.ts', code);
console.log("StorageService updated");
