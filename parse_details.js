const names = [
  'Rupon : ["2026-07-06","2026-07-12","2026-07-11","2026-07-06T17:50:51.381Z"]',
  'Selim Rabbi : ["2026-06-23","2026-07-24","2026-07-23","2026-07-27","2026-06-23T10:37:48.621Z"]',
  'Subrata : ["2026-06-14","2026-07-06","2026-07-05","2026-07-09","2026-06-14T13:30:37.411Z"]',
  'Orko : ["2026-07-03","2026-07-29","2026-07-28","2026-07-03T06:08:53.655Z"]',
  'Mehedi Hasan : ["2026-06-21","2026-07-17","2026-07-16","2026-07-15","2026-06-21T16:49:05.423Z"]',
  'Juthi Majumder  : ["2026-05-08","2026-07-06","2026-07-03","2026-07-01","2026-05-08T20:39:57.833Z"]'
];

let datesInJuly = new Set();
let bookingsCount = names.length;

names.forEach(str => {
    let match = str.match(/\[(.*)\]/);
    if(match) {
        let arr = JSON.parse('[' + match[1] + ']');
        arr.forEach(d => {
            if(d.includes('-07-') && d.length <= 10) {
                datesInJuly.add(d);
            }
        });
    }
});
console.log("Total Bookings:", bookingsCount);
console.log("Distinct event dates in July:", datesInJuly.size);
console.log("Dates:", Array.from(datesInJuly).sort());
