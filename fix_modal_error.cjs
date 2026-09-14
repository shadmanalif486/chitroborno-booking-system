const fs = require('fs');

let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const targetState = `  const [instantPhotoDelivery, setInstantPhotoDelivery] = useState(!!booking.instantPhotoDelivery);`;
const replaceState = `  const [instantPhotoDelivery, setInstantPhotoDelivery] = useState(!!booking.instantPhotoDelivery);
  const [needsAlbum, setNeedsAlbum] = useState(!!booking.needsAlbum);
  const [needsPendrive, setNeedsPendrive] = useState(!!booking.needsPendrive);`;

if (code.includes(targetState) && !code.includes('needsAlbum')) {
    code = code.replace(targetState, replaceState);
    
    // Also update the sync logic inside BookingDetailsModal
    const targetSync = `    setInstantPhotoDelivery(!!booking.instantPhotoDelivery);`;
    const replaceSync = `    setInstantPhotoDelivery(!!booking.instantPhotoDelivery);
    setNeedsAlbum(!!booking.needsAlbum);
    setNeedsPendrive(!!booking.needsPendrive);`;
    if (code.includes(targetSync)) {
        code = code.replace(targetSync, replaceSync);
    }
    
    // Also update getFullPayload inside BookingDetailsModal
    const targetPayload = `      instantPhotoDelivery
  });`;
    const replacePayload = `      instantPhotoDelivery,
      needsAlbum,
      needsPendrive
  });`;
    if (code.includes(targetPayload)) {
        code = code.replace(targetPayload, replacePayload);
    }
    
    fs.writeFileSync('src/BookingApp.tsx', code);
    console.log("Fixed BookingDetailsModal needsAlbum error");
} else {
    console.log("Could not apply fix or already applied.");
}
