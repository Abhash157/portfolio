// Where the signals on the globe start and end. The visitor's end comes from the
// time zone their browser reports: no permission prompt, and nothing is sent

export const NEPAL = { lat: 28.2, lon: 84.1 };

// Time zone -> [lat, lon]. Some browsers still report the old names
const ZONES = {
    'Asia/Kathmandu': [27.7, 85.3], 'Asia/Katmandu': [27.7, 85.3],
    'Asia/Kolkata': [22.6, 88.4], 'Asia/Calcutta': [22.6, 88.4], 'Asia/Colombo': [6.9, 79.9],
    'Asia/Dhaka': [23.8, 90.4], 'Asia/Thimphu': [27.5, 89.6], 'Asia/Karachi': [24.9, 67],
    'Asia/Dubai': [25.2, 55.3], 'Asia/Qatar': [25.3, 51.5], 'Asia/Riyadh': [24.7, 46.7], 'Asia/Kuwait': [29.4, 48],
    'Asia/Tehran': [35.7, 51.4], 'Asia/Baghdad': [33.3, 44.4], 'Asia/Jerusalem': [31.8, 35.2], 'Asia/Tashkent': [41.3, 69.3],
    'Asia/Bangkok': [13.8, 100.5], 'Asia/Ho_Chi_Minh': [10.8, 106.7], 'Asia/Saigon': [10.8, 106.7],
    'Asia/Yangon': [16.8, 96.2], 'Asia/Rangoon': [16.8, 96.2], 'Asia/Jakarta': [-6.2, 106.8],
    'Asia/Kuala_Lumpur': [3.1, 101.7], 'Asia/Singapore': [1.4, 103.8], 'Asia/Manila': [14.6, 121],
    'Asia/Hong_Kong': [22.3, 114.2], 'Asia/Shanghai': [31.2, 121.5], 'Asia/Taipei': [25, 121.6],
    'Asia/Seoul': [37.6, 127], 'Asia/Tokyo': [35.7, 139.7],
    'Europe/London': [51.5, -0.1], 'Europe/Dublin': [53.3, -6.3], 'Europe/Lisbon': [38.7, -9.1],
    'Europe/Madrid': [40.4, -3.7], 'Europe/Paris': [48.9, 2.4], 'Europe/Brussels': [50.8, 4.4],
    'Europe/Amsterdam': [52.4, 4.9], 'Europe/Berlin': [52.5, 13.4], 'Europe/Zurich': [47.4, 8.5],
    'Europe/Rome': [41.9, 12.5], 'Europe/Vienna': [48.2, 16.4], 'Europe/Prague': [50.1, 14.4],
    'Europe/Warsaw': [52.2, 21], 'Europe/Stockholm': [59.3, 18.1], 'Europe/Oslo': [59.9, 10.8],
    'Europe/Copenhagen': [55.7, 12.6], 'Europe/Helsinki': [60.2, 24.9], 'Europe/Athens': [38, 23.7],
    'Europe/Bucharest': [44.4, 26.1], 'Europe/Kyiv': [50.5, 30.5], 'Europe/Kiev': [50.5, 30.5],
    'Europe/Istanbul': [41, 29], 'Europe/Moscow': [55.8, 37.6],
    'Africa/Cairo': [30, 31.2], 'Africa/Lagos': [6.5, 3.4], 'Africa/Accra': [5.6, -0.2],
    'Africa/Nairobi': [-1.3, 36.8], 'Africa/Johannesburg': [-26.2, 28], 'Africa/Casablanca': [33.6, -7.6],
    'America/New_York': [40.7, -74], 'America/Toronto': [43.7, -79.4], 'America/Halifax': [44.6, -63.6],
    'America/Chicago': [41.9, -87.6], 'America/Denver': [39.7, -105], 'America/Phoenix': [33.4, -112.1],
    'America/Los_Angeles': [34, -118.2], 'America/Vancouver': [49.3, -123.1], 'America/Anchorage': [61.2, -149.9],
    'America/Mexico_City': [19.4, -99.1], 'America/Bogota': [4.7, -74.1], 'America/Lima': [-12, -77],
    'America/Santiago': [-33.4, -70.7], 'America/Sao_Paulo': [-23.5, -46.6],
    'America/Argentina/Buenos_Aires': [-34.6, -58.4], 'America/Buenos_Aires': [-34.6, -58.4],
    'Pacific/Honolulu': [21.3, -157.9], 'Pacific/Auckland': [-36.8, 174.8],
    'Australia/Perth': [-31.9, 115.9], 'Australia/Adelaide': [-34.9, 138.6], 'Australia/Brisbane': [-27.5, 153],
    'Australia/Sydney': [-33.9, 151.2], 'Australia/Melbourne': [-37.8, 145],
};

// Old names, shown as the cities are called now
const RENAMED = { Katmandu: 'Kathmandu', Calcutta: 'Kolkata', Saigon: 'Ho Chi Minh City', Rangoon: 'Yangon', Kiev: 'Kyiv' };

// A rough latitude for each region, for zones missing from the table
const LATITUDES = { America: 35, Europe: 50, Asia: 30, Africa: 5, Australia: -30, Pacific: -18 };

export function visitorPlace(zone = '', offsetMinutes = 0) {
    const known = Object.hasOwn(ZONES, zone);
    const [region] = zone.split('/');
    const [lat, lon] = known ? ZONES[zone] : [LATITUDES[region] ?? 25, (offsetMinutes / 60) * 15];
    const last = zone.includes('/') ? zone.split('/').at(-1) : '';
    const city = last && region !== 'Etc' ? (RENAMED[last] ?? last.replace(/_/g, ' ')) : 'your part of the world';
    return { lat, lon, city, home: /\/(Kathmandu|Katmandu)$/.test(zone) };
}

export function visitorNow() {
    return visitorPlace(Intl.DateTimeFormat().resolvedOptions().timeZone, -new Date().getTimezoneOffset());
}

export function nepalClock(date = new Date()) {
    const format = (options) => new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kathmandu', ...options }).format(date);
    const hour = Number(format({ hour: 'numeric', hourCycle: 'h23' }));
    const time = format({ hour: 'numeric', minute: '2-digit' }).replace(/\s/g, ' ').toLowerCase();
    return { time, asleep: hour >= 23 || hour < 7 };
}
