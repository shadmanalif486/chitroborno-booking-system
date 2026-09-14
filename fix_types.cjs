const fs = require('fs');

let code = fs.readFileSync('types.ts', 'utf-8');
const target = `  coverPhotoUrl?: string; // New: Cover Photo for Gallery`;
const replacement = `  coverPhotoUrl?: string; // New: Cover Photo for Gallery
  needsAlbum?: boolean;
  needsPendrive?: boolean;`;

if (code.includes(target) && !code.includes('needsAlbum')) {
    code = code.replace(target, replacement);
    fs.writeFileSync('types.ts', code);
    console.log("Types updated");
} else {
    console.log("Failed to update types");
}
