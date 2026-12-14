/** The companion's few lines, in English and Bangla like the phone app. */
const en = {
  title: 'Dinpanji',
  subtitle: 'For your computer',
  today: 'At your computer today',
  lateNight: 'After 11 PM last night',
  stretch: 'Longest stretch without a break',
  notMeasured: 'not measured',
  privacy: 'Only when this computer is in use is noted, never what you do on it.',
  paused: 'Paused until {{time}}',
  pauseHour: 'Pause for an hour',
  resume: 'Resume',
  startWithComputer: 'Start with the computer',
  idleUnknown: "This computer doesn't say when it was last used, so no minutes are counted.",
  syncTitle: 'Share with your phone',
  syncIntro: 'Connect the same Google account you use for sync on your phone. Dinpanji only sees the files it made in your Drive.',
  connect: 'Connect Google Drive',
  connecting: 'Finish signing in in your browser…',
  notConfigured: 'This build has no Google sign-in set up, so it keeps your minutes on this computer only.',
  signedInAs: 'Syncing as {{email}}',
  signedIn: 'Syncing with Google Drive',
  signOut: 'Disconnect',
  lastSync: 'Last shared {{time}} with {{devices}} devices',
  syncing: 'Sharing…',
  syncError: "Couldn't reach Google Drive. It will try again soon.",
  lockedTitle: 'Your sync is sealed with a passphrase',
  lockedIntro: 'Type the passphrase you set on your phone. It stays on this computer, in the system keychain.',
  passphrase: 'Passphrase',
  unlock: 'Unlock',
  wrongPassphrase: "That passphrase doesn't open your files.",
  signInAgain: 'Google asked to sign in again.',
  workTitle: 'Work apps',
  workSwitch: 'Count minutes in work apps',
  workPrivacy:
    'Notes which app is in front, by its name only, never window titles or what is inside. Only minutes in apps marked as work are shared with your phone.',
  workUnknown: "This desktop doesn't let apps see which window is in front, so only overall time is counted.",
  workToday: 'In work apps today',
  workNoneSeen: 'Apps you use will show here so you can mark which ones are for work.',
  workChoose: 'Mark the apps you use for work. Your choices sync with your phone.',
  kind_work: 'Work',
  kind_both: 'Both',
  kind_personal: 'Not work',
  breakTitle: 'Breaks',
  breakRemind: 'Remind me to take a break',
  breakOff: 'Off',
  breakAfter: 'After {{time}} without one',
  breakNote:
    'A notification comes after this long at the computer without two minutes or more away, then every half hour if you keep going. Pausing stops it too.',
  breakNotifyTitle: 'Time for a short break',
  breakNotifyBody: "You've been at the computer for over {{time}}. A few minutes away from the screen helps.",
};

type Key = keyof typeof en;

const bn: Record<Key, string> = {
  title: 'দিনপঞ্জি',
  subtitle: 'তোমার কম্পিউটারের জন্য',
  today: 'আজ কম্পিউটারে',
  lateNight: 'গত রাত ১১টার পর',
  stretch: 'বিরতি ছাড়া সবচেয়ে লম্বা সময়',
  notMeasured: 'মাপা হয়নি',
  privacy: 'শুধু কখন কম্পিউটার ব্যবহার হচ্ছে তা দেখা হয়, কী করছ তা কখনো না।',
  paused: '{{time}} পর্যন্ত থামানো',
  pauseHour: 'এক ঘণ্টা থামাও',
  resume: 'আবার চালু করো',
  startWithComputer: 'কম্পিউটার চালু হলে খুলবে',
  idleUnknown: 'এই কম্পিউটার জানায় না শেষ কখন ব্যবহার হয়েছে, তাই কোনো মিনিট গোনা হচ্ছে না।',
  syncTitle: 'ফোনের সাথে ভাগ করো',
  syncIntro: 'ফোনে সিঙ্কের জন্য যে Google অ্যাকাউন্ট ব্যবহার করো, সেটাই যুক্ত করো। Drive-এ দিনপঞ্জি শুধু নিজের বানানো ফাইল দেখে।',
  connect: 'Google Drive যুক্ত করো',
  connecting: 'ব্রাউজারে সাইন-ইন শেষ করো…',
  notConfigured: 'এই সংস্করণে Google সাইন-ইন নেই, তাই মিনিটগুলো শুধু এই কম্পিউটারেই থাকে।',
  signedInAs: '{{email}} হিসেবে সিঙ্ক হচ্ছে',
  signedIn: 'Google Drive-এর সাথে সিঙ্ক হচ্ছে',
  signOut: 'বিচ্ছিন্ন করো',
  lastSync: 'শেষ ভাগ {{time}}, {{devices}}টি ডিভাইসের সাথে',
  syncing: 'ভাগ হচ্ছে…',
  syncError: 'Google Drive-এ পৌঁছানো গেল না। একটু পরে আবার চেষ্টা করবে।',
  lockedTitle: 'তোমার সিঙ্ক পাসফ্রেজ দিয়ে বন্ধ',
  lockedIntro: 'ফোনে যে পাসফ্রেজ দিয়েছিলে সেটা লেখো। এটা এই কম্পিউটারের কি-চেইনেই থাকে।',
  passphrase: 'পাসফ্রেজ',
  unlock: 'খোলো',
  wrongPassphrase: 'এই পাসফ্রেজে তোমার ফাইল খোলে না।',
  signInAgain: 'Google আবার সাইন-ইন করতে বলেছে।',
  workTitle: 'কাজের অ্যাপ',
  workSwitch: 'কাজের অ্যাপে কাটানো মিনিট গুনো',
  workPrivacy:
    'সামনে কোন অ্যাপ খোলা, শুধু তার নাম দেখা হয়; জানালার শিরোনাম বা ভেতরের কিছু কখনো না। শুধু কাজের অ্যাপে কাটানো মিনিট ফোনের সাথে ভাগ হয়।',
  workUnknown: 'এই ডেস্কটপ অ্যাপগুলোকে দেখতে দেয় না কোন জানালা সামনে, তাই শুধু মোট সময় গোনা হয়।',
  workToday: 'আজ কাজের অ্যাপে',
  workNoneSeen: 'তুমি যে অ্যাপগুলো ব্যবহার করো সেগুলো এখানে আসবে, যাতে কোনগুলো কাজের তা চিহ্নিত করতে পারো।',
  workChoose: 'কাজের জন্য যে অ্যাপ ব্যবহার করো, সেগুলো চিহ্নিত করো। তোমার পছন্দ ফোনের সাথে সিঙ্ক হয়।',
  kind_work: 'কাজ',
  kind_both: 'দুটোই',
  kind_personal: 'কাজ নয়',
  breakTitle: 'বিরতি',
  breakRemind: 'বিরতি নিতে মনে করিয়ে দাও',
  breakOff: 'বন্ধ',
  breakAfter: 'বিরতি ছাড়া {{time}} পর',
  breakNote:
    'দুই মিনিট বা তার বেশি না সরে এতক্ষণ কম্পিউটারে থাকলে একটা নোটিফিকেশন আসবে, তারপর চালিয়ে গেলে প্রতি আধা ঘণ্টায়। থামিয়ে রাখলে এটাও থামে।',
  breakNotifyTitle: 'একটু বিরতির সময়',
  breakNotifyBody: 'বিরতি ছাড়া কম্পিউটারে {{time}} পেরিয়ে গেছে। কয়েক মিনিট স্ক্রিন থেকে দূরে থাকলে ভালো লাগবে।',
};

export const lang: 'en' | 'bn' = navigator.language.toLowerCase().startsWith('bn') ? 'bn' : 'en';
const table = lang === 'bn' ? bn : en;

export function t(key: Key, values: Record<string, string | number> = {}): string {
  return table[key].replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? ''));
}

export function minutesText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  const text = lang === 'bn' ? (h ? `${h} ঘ ${m} মি` : `${m} মি`) : h ? `${h} h ${m} min` : `${m} min`;
  return lang === 'bn' ? text.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]!) : text;
}
