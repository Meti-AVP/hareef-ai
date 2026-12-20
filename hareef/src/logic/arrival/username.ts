/**
 * Username suggestions from a player's name (BRD RULE-11: 5–15 chars).
 * Arabic names are romanised with an Egyptian-spelling dictionary first, then a letter map.
 */
const NAMES: Record<string, string> = {
  يوسف: 'youssef', محمد: 'mohamed', أحمد: 'ahmed', احمد: 'ahmed', عمر: 'omar', علي: 'ali', على: 'ali', مصطفى: 'mostafa',
  محمود: 'mahmoud', عادل: 'adel', حسن: 'hassan', حسين: 'hussein', إبراهيم: 'ibrahim', ابراهيم: 'ibrahim', خالد: 'khaled',
  كريم: 'karim', مروان: 'marwan', زياد: 'ziad', سيف: 'seif', ياسين: 'yassin', عبدالله: 'abdallah', عبدالرحمن: 'abdelrahman',
  عمرو: 'amr', طارق: 'tarek', هشام: 'hesham', سامي: 'samy', مازن: 'mazen', آدم: 'adam', ادم: 'adam', يحيى: 'yehia', بلال: 'belal',
  حمزة: 'hamza', أنس: 'anas', انس: 'anas', إسلام: 'eslam', اسلام: 'eslam', شريف: 'sherif', وليد: 'walid', فارس: 'fares',
  رامي: 'ramy', تامر: 'tamer', ممدوح: 'mamdouh', صلاح: 'salah', جمال: 'gamal', سعيد: 'saeed', السيد: 'elsayed', سيد: 'sayed',
  عبده: 'abdo', رضا: 'reda', فتحي: 'fathy', نبيل: 'nabil', منير: 'mounir', عصام: 'essam', مجدي: 'magdy', حازم: 'hazem',
  مريم: 'mariam', سارة: 'sara', ساره: 'sara', نور: 'nour', فاطمة: 'fatma', هبة: 'heba', ملك: 'malak', جنى: 'jana', حبيبة: 'habiba',
  شهد: 'shahd', رحمة: 'rahma', ندى: 'nada', منة: 'menna', سلمى: 'salma', فرح: 'farah', ياسمين: 'yasmin', دينا: 'dina', رنا: 'rana',
  آية: 'aya', اية: 'aya', هنا: 'hana', لجين: 'logain', جودي: 'jody', تسنيم: 'tasneem', روان: 'rawan', ليلى: 'laila',
};

const LETTERS: Record<string, string> = {
  ا: 'a', أ: 'a', إ: 'e', آ: 'a', ب: 'b', ت: 't', ث: 's', ج: 'g', ح: 'h', خ: 'kh', د: 'd', ذ: 'z', ر: 'r', ز: 'z', س: 's',
  ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'k', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', ة: 'a',
  و: 'o', ي: 'y', ى: 'a', ء: '', ؤ: 'o', ئ: 'e',
};

const stripMarks = (s: string) => s.replace(/[ً-ْٰـ]/g, '');

function romanizeWord(w: string): string {
  const clean = stripMarks(w);
  if (NAMES[clean]) return NAMES[clean];
  if (/^[a-z0-9]+$/i.test(clean)) return clean.toLowerCase();
  let out = '';
  for (const ch of clean) out += LETTERS[ch] ?? (/[a-z0-9]/i.test(ch) ? ch.toLowerCase() : '');
  // a light vowel heuristic so "سمير" → "samir" rather than "smyr"
  out = out.replace(/^([bcdfghjklmnpqrstvwxz])([bcdfghjklmnpqrstvwxz])/, '$1a$2').replace(/y([bcdfghjklmnpqrstvwxz])/g, 'i$1');
  return out;
}

export function romanizeName(name: string): string[] {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(romanizeWord)
    .filter((w) => w.length > 0);
}

export const USERNAME_RE = /^[a-z0-9._]{5,15}$/;

export function usernameProblem(u: string): 'short' | 'long' | 'chars' | null {
  if (u.length < 5) return 'short';
  if (u.length > 15) return 'long';
  if (!/^[a-z0-9._]+$/.test(u)) return 'chars';
  return null;
}

/** Demo "taken" handles so the availability check has something to say. */
const TAKEN = new Set(['mohamed', 'ahmed.ali', 'youssef', 'omar10', 'hareef', 'mo.salah', 'salah11']);
export const isTaken = (u: string) => TAKEN.has(u);

/** 3 short, valid, deterministic suggestions from a name + birth year. */
export function suggestUsernames(name: string, birthYear?: number): string[] {
  const parts = romanizeName(name);
  if (!parts.length) return [];
  const [first, second] = parts;
  const yy = birthYear ? String(birthYear).slice(-2) : '10';
  const raw = [
    second ? `${first}.${second}` : `${first}.${yy}`,
    `${first}${yy}`,
    second ? `${first}_${second[0]}${yy}` : `${first}.fc`,
    second ? `${second}.${first}` : `the.${first}`,
  ];
  const fit = (u: string) => {
    let s = u.toLowerCase().replace(/[^a-z0-9._]/g, '');
    if (s.length > 15) s = s.slice(0, 15).replace(/[._]+$/, '');
    while (s.length < 5) s += yy;
    return s.slice(0, 15);
  };
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of raw.map(fit)) {
    if (!seen.has(u) && !isTaken(u) && !usernameProblem(u)) {
      seen.add(u);
      out.push(u);
    }
    if (out.length === 3) break;
  }
  return out;
}

/** True when the string is mostly Latin letters (to fill `nameEn`). */
export const isLatin = (s: string) => /^[\sa-z.'-]+$/i.test(s.trim());
