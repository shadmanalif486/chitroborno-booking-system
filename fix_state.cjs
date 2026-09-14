const fs = require('fs');

let code = fs.readFileSync('src/BookingApp.tsx', 'utf-8');

const targetState = `  const [instantPhotoDelivery, setInstantPhotoDelivery] = useState(!!booking.instantPhotoDelivery);`;
const replaceState = `  const [instantPhotoDelivery, setInstantPhotoDelivery] = useState(!!booking.instantPhotoDelivery);
  const [needsAlbum, setNeedsAlbum] = useState(!!booking.needsAlbum);
  const [needsPendrive, setNeedsPendrive] = useState(!!booking.needsPendrive);`;

if (code.includes(targetState) && !code.includes('const [needsAlbum')) {
    code = code.replace(targetState, replaceState);
}

const targetSync = `    setInstantPhotoDelivery(!!booking.instantPhotoDelivery);`;
const replaceSync = `    setInstantPhotoDelivery(!!booking.instantPhotoDelivery);
    setNeedsAlbum(!!booking.needsAlbum);
    setNeedsPendrive(!!booking.needsPendrive);`;

if (code.includes(targetSync) && !code.includes('setNeedsAlbum(!!booking')) {
    code = code.replace(targetSync, replaceSync);
}

fs.writeFileSync('src/BookingApp.tsx', code);
console.log("Fixed missing states in BookingApp.tsx");
