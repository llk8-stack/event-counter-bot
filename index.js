const { Client, GatewayIntentBits, Events } = require('discord.js');
const fs = require('fs');
const http = require('http');
const https = require('https');

const TOKEN = process.env.DISCORD_TOKEN || 'ضع_توكن_البوت_هنا';
const FORUM_CHANNEL_ID = process.env.FORUM_CHANNEL_ID || '1576403878126026828';
const OWNER_ID = process.env.OWNER_ID || '1310352634485670009';
const FIREBASE_DB_URL = (
  process.env.FIREBASE_DB_URL ||
  'https://event-counter-db-default-rtdb.firebaseio.com'
).replace(/\/+$/, '');
const DATA_FILE = './stats.json';
const PORT = process.env.PORT || 3000;

const KURDO_NAMES = ['kurdo ali', 'kurdo', 'كوردو علي', 'كوردو'];
const ABOOD_NAMES = ['dr abood', 'abood', 'عبوود', 'عبود', 'دكتور عبود'];
const HAIFA_NAMES = ['queen haifa', 'queen haif', 'كوين هيفاء', 'هيفاء'];
const ALLOWED_SUPERVISORS = [...KURDO_NAMES, ...ABOOD_NAMES, ...HAIFA_NAMES];

const ALLOWED_ORGANIZERS = [
  'sir hossein',
  'ali aim',
  'queen haifa',
  'wolf ekab',
  'dr abdullah',
  'doctor abdullah',
  'kenano kenan',
  'dana bandar',
  'jahan fawzi',
  'mr yeslm',
];

const KNOWN_EVENT_LABELS = [
  { key: 'تيزر', label: '⚡ تيزر' },
  { key: 'دق الباب', label: '🚪 دق الباب' },
  { key: 'سباق', label: '🏃 سباق' },
  { key: 'شد الحبل', label: '🪢 شد الحبل' },
  { key: 'الطلقة المحظورة', label: '🚫 الطلقة المحظورة' },
  { key: 'الجاسوس', label: '🕵️ الجاسوس' },
  { key: 'حجر - ورقة - مقص', label: '✂️ حجر - ورقة - مقص' },
  { key: 'سؤال وجواب', label: '❓ سؤال وجواب' },
  { key: 'الكرسي', label: '🪑 الكرسي' },
  { key: 'المصارعة', label: '🤼 المصارعة' },
  { key: 'احزر الرقم', label: '🔢 احزر الرقم' },
  { key: 'حماية القائد', label: '👑 حماية القائد' },
  { key: 'الاستيلاء', label: '🚩 الاستيلاء' },
  { key: 'نظرة أولى', label: '👀 نظرة أولى' },
  { key: 'ردة فعل سريع', label: '🏎️ ردة فعل سريع' },
  { key: 'الحظ', label: '🚫 الحظ' },
  { key: 'أرقام', label: '🔢 أرقام' },
  { key: 'دعس لاعبين', label: '🚗 دعس لاعبين' },
  { key: 'تيزر جماعي', label: '💂 تيزر جماعي' },
  { key: 'توازن', label: '🏂 توازن' },
  { key: 'ممرات الموت', label: '⚰️ ممرات الموت' },
  { key: 'غرفة تعذيب', label: '💀 غرفة تعذيب' },
  { key: 'رهينة', label: '🗿 رهينة' },
  { key: 'بدل مكانك', label: '🤼 بدل مكانك' },
  { key: 'نار وثلج', label: '🔥❄️ نار وثلج' },
];

const PROTECTED_WAW_EVENTS = [
  {
    regex: /سؤال\s*(?:و|-)?\s*جواب|سوال\s*(?:و|-)?\s*جواب/gu,
    token: '__COMPOUND_QNA__',
    restored: 'سؤال وجواب',
  },
  {
    regex: /حجر\s*(?:و|-)?\s*ورقة?\s*(?:و|-)?\s*مقص/gu,
    token: '__COMPOUND_RPS__',
    restored: 'حجر - ورقة - مقص',
  },
  {
    regex: /نار\s*(?:و|-)?\s*ثلج/gu,
    token: '__COMPOUND_FIREICE__',
    restored: 'نار وثلج',
  },
];

const KNOWN_EVENT_PATTERNS = [
  'تيزر جماعي',
  'تيزر 1v1',
  'تيزر 2v2',
  'فايت تيزر',
  'تيزر',
  'دق الباب',
  'سباق',
  'شد الحبل',
  'الطلقة المحظورة',
  'طلقة محظورة',
  'الجاسوس',
  'جاسوس',
  'حجر - ورقة - مقص',
  'سؤال وجواب',
  'سؤال و جواب',
  'سوال وجواب',
  'الكرسي',
  'كرسي',
  'المصارعة',
  'مصارعة',
  'ملاكمة',
  'ملاكمه',
  'جاوب غلط',
  'احزر الرقم',
  'احزر',
  'حماية القائد',
  'قال القائد',
  'الاستيلاء',
  'استيلاء',
  'نظرة أولى',
  'نظرة اولى',
  'ردة فعل سريع',
  'ردة فعل',
  'الحظ',
  'جرب حضك',
  'جرب حظك',
  'حظ',
  'أرقام',
  'ارقام',
  'دعس لاعبين',
  'دعس',
  'توازن',
  'ممرات الموت',
  'غرفة تعذيب',
  'رهينة',
  'رهينه',
  'بدل مكانك',
  'نار وثلج',
];

http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bot is running');
  })
  .listen(PORT, () => {
    console.log('HTTP server listening on port ' + PORT);
  });

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

function getDefaultData() {
  return {
    leadership: {},
    organization: {},
    supervision: {},
    eventCounts: {},
    jointFactions: 0,
    jointAdmin: 0,
    lastWeekEvents: 184,
    newMembers: [],
    leftMembers: [],
    weeklyDeparted: [],
    customEvaluations: {},
    archives: [],
    appliedReports: {},
  };
}

function normalizeStatsPayload(parsed) {
  const defaults = getDefaultData();
  const src = parsed && typeof parsed === 'object' ? parsed : {};
  return {
    leadership:
      src.leadership && typeof src.leadership === 'object' ? src.leadership : {},
    organization:
      src.organization && typeof src.organization === 'object'
        ? src.organization
        : {},
    supervision:
      src.supervision && typeof src.supervision === 'object'
        ? src.supervision
        : {},
    eventCounts:
      src.eventCounts && typeof src.eventCounts === 'object'
        ? src.eventCounts
        : {},
    jointFactions:
      typeof src.jointFactions === 'number'
        ? src.jointFactions
        : defaults.jointFactions,
    jointAdmin:
      typeof src.jointAdmin === 'number' ? src.jointAdmin : defaults.jointAdmin,
    lastWeekEvents:
      typeof src.lastWeekEvents === 'number'
        ? src.lastWeekEvents
        : defaults.lastWeekEvents,
    newMembers: Array.isArray(src.newMembers)
      ? src.newMembers
      : defaults.newMembers,
    leftMembers: Array.isArray(src.leftMembers)
      ? src.leftMembers
      : defaults.leftMembers,
    weeklyDeparted: Array.isArray(src.weeklyDeparted)
      ? src.weeklyDeparted
      : defaults.weeklyDeparted,
    customEvaluations:
      src.customEvaluations && typeof src.customEvaluations === 'object'
        ? src.customEvaluations
        : {},
    archives: Array.isArray(src.archives) ? src.archives : defaults.archives,
    appliedReports:
      src.appliedReports && typeof src.appliedReports === 'object'
        ? src.appliedReports
        : {},
  };
}

let cachedStats = null;

function writeLocalBackup(payload) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2));
  } catch (e) {
    // تجاهل أخطاء الكتابة المحلية المؤقتة
  }
}

function readLocalBackup() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      return normalizeStatsPayload(JSON.parse(raw || '{}'));
    }
  } catch (e) {
    // تجاهل أخطاء القراءة المحلية
  }
  return getDefaultData();
}

function firebaseRequest(method, bodyObj = null) {
  return new Promise((resolve, reject) => {
    if (!FIREBASE_DB_URL) {
      return reject(new Error('FIREBASE_DB_URL is not configured'));
    }

    const endpoint = new URL(`${FIREBASE_DB_URL}/botStats.json`);
    const payloadStr = bodyObj !== null ? JSON.stringify(bodyObj) : null;

    const options = {
      hostname: endpoint.hostname,
      port: endpoint.port || 443,
      path: `${endpoint.pathname}${endpoint.search}`,
      method,
      headers: {
        Accept: 'application/json',
      },
    };

    if (payloadStr !== null) {
      options.headers['Content-Type'] = 'application/json; charset=utf-8';
      options.headers['Content-Length'] = Buffer.byteLength(payloadStr, 'utf8');
    }

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(
            new Error(`Firebase HTTP ${res.statusCode}: ${data}`)
          );
        }
        try {
          resolve(data ? JSON.parse(data) : null);
        } catch (err) {
          reject(err);
        }
      });
    });

    req.on('error', reject);
    if (payloadStr !== null) {
      req.write(payloadStr);
    }
    req.end();
  });
}

async function loadStats() {
  if (cachedStats) {
    try {
      const remote = await firebaseRequest('GET');
      if (remote && typeof remote === 'object') {
        cachedStats = normalizeStatsPayload(remote);
        writeLocalBackup(cachedStats);
      }
      return cachedStats;
    } catch (e) {
      return cachedStats;
    }
  }

  try {
    const remote = await firebaseRequest('GET');
    if (remote && typeof remote === 'object') {
      cachedStats = normalizeStatsPayload(remote);
      writeLocalBackup(cachedStats);
      return cachedStats;
    }
    const local = readLocalBackup();
    cachedStats = local;
    await firebaseRequest('PUT', local).catch(() => {});
    return cachedStats;
  } catch (e) {
    cachedStats = readLocalBackup();
    return cachedStats;
  }
}

async function saveStats(data) {
  const payload = normalizeStatsPayload(data);
  cachedStats = payload;
  writeLocalBackup(payload);
  try {
    await firebaseRequest('PUT', payload);
  } catch (e) {
    console.error('Firebase save error:', e.message);
  }
}

function normalizeText(str) {
  return String(str || '')
    .replace(/<@!?(\d+)>/g, '$1')
    .replace(/^\s*\d+\s*[-–—.)•*]*\s*/u, '')
    .toLowerCase()
    .replace(/\bdr\b/gi, 'doctor')
    .replace(/\byip\b/gi, 'vip')
    .replace(/[أإآا]/g, 'ا')
    .replace(/[ةه]/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s+@./&-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanName(str) {
  return String(str || '')
    .replace(/<@!?(\d+)>/g, '$1')
    .replace(/^\s*\d+\s*[-–—.)•*]*\s*/u, '')
    .replace(/[^\p{L}\p{N}\s+@./&-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function protectCompoundEventNames(text) {
  let out = String(text || '');
  for (const item of PROTECTED_WAW_EVENTS) {
    out = out.replace(item.regex, item.token);
  }
  return out;
}

function restoreCompoundEventNames(text) {
  let out = String(text || '');
  for (const item of PROTECTED_WAW_EVENTS) {
    out = out.replace(new RegExp(item.token, 'g'), item.restored);
  }
  return out;
}

function canonicalEventName(rawEvent) {
  const restoredRaw = restoreCompoundEventNames(rawEvent);
  const n = normalizeText(restoredRaw)
    .replace(/^(?:اسم\s*(?:ال)?فعاليه|(?:ال)?فعاليه)\s*/iu, '')
    .trim();

  if (!n) return '';
  if (n.includes('تيزر جماعي')) return 'تيزر جماعي';
  if (
    n === 'تيزر' ||
    n.startsWith('تيزر ') ||
    n.endsWith(' تيزر') ||
    n.includes('فايت تيزر')
  ) {
    return 'تيزر';
  }
  if (n.includes('دق الباب')) return 'دق الباب';
  if (n.includes('سباق')) return 'سباق';
  if (n.includes('شد الحبل')) return 'شد الحبل';
  if (n.includes('الطلقه المحظوره') || n.includes('طلقه محظوره')) {
    return 'الطلقة المحظورة';
  }
  if (n.includes('الجاسوس') || n === 'جاسوس') return 'الجاسوس';
  if (n.includes('حجر') && n.includes('ورقه') && n.includes('مقص')) {
    return 'حجر - ورقة - مقص';
  }
  if (n.includes('سوال وجواب') || n.includes('سؤال وجواب')) {
    return 'سؤال وجواب';
  }
  if (n.includes('الكرسي') || n === 'كرسي') return 'الكرسي';
  if (n.includes('المصارعه') || n.includes('مصارعه')) return 'المصارعة';
  if (n.includes('احزر الرقم') || n.includes('احزر')) return 'احزر الرقم';
  if (n.includes('حمايه القائد')) return 'حماية القائد';
  if (n.includes('الاستيلاء') || n.includes('استيلاء')) return 'الاستيلاء';
  if (n.includes('نظره اولي') || n.includes('نظره اولى')) return 'نظرة أولى';
  if (n.includes('رده فعل')) return 'ردة فعل سريع';
  if (
    n.includes('الحظ') ||
    n.includes('حضك') ||
    n.includes('حظك') ||
    n === 'حظ'
  ) {
    return 'الحظ';
  }
  if (n === 'ارقام' || n.includes('ارقام')) return 'أرقام';
  if (n.includes('دعس')) return 'دعس لاعبين';
  if (n.includes('توازن')) return 'توازن';
  if (n.includes('ممرات الموت')) return 'ممرات الموت';
  if (n.includes('غرفه تعذيب')) return 'غرفة تعذيب';
  if (n.includes('رهينه')) return 'رهينة';
  if (n.includes('بدل مكانك')) return 'بدل مكانك';
  if (n.includes('نار وثلج')) return 'نار وثلج';

  return cleanName(restoredRaw);
}

function splitGluedKnownEvents(segment) {
  const restored = restoreCompoundEventNames(segment);
  const cleaned = cleanName(restored);
  if (!cleaned) return [];

  if (
    /سؤال\s*(?:و|-)?\s*جواب|سوال\s*(?:و|-)?\s*جواب/iu.test(cleaned)
  ) {
    return [cleaned];
  }

  const nSegment = normalizeText(cleaned);
  if (!nSegment) return [];

  const matches = [];
  const sortedPatterns = [...KNOWN_EVENT_PATTERNS].sort(
    (a, b) => normalizeText(b).length - normalizeText(a).length
  );

  const working = ` ${nSegment} `;
  for (const pat of sortedPatterns) {
    const nPat = normalizeText(pat);
    if (!nPat) continue;
    const escaped = nPat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gu');
    let m;
    while ((m = regex.exec(working)) !== null) {
      const startIdx = m.index;
      const endIdx = startIdx + m[0].length;
      const overlaps = matches.some(
        (existing) =>
          Math.max(existing.start, startIdx) < Math.min(existing.end, endIdx)
      );
      if (!overlaps) {
        matches.push({ start: startIdx, end: endIdx, text: pat });
      }
    }
  }

  matches.sort((a, b) => a.start - b.start);
  if (matches.length <= 1) {
    return [cleaned];
  }

  return matches.map((m) => cleanName(m.text)).filter(Boolean);
}

function extractEventsList(rawEventsText) {
  const cleanedRaw = String(rawEventsText || '').trim();
  if (!cleanedRaw) return [];

  const protectedText = protectCompoundEventNames(cleanedRaw);

  const initialParts = protectedText
    .split(/\s*(?:\+|[-–—]+|[،,;؛'’]+|\s+و\s+)\s*/u)
    .map((part) => restoreCompoundEventNames(cleanName(part)))
    .filter((part) => {
      if (!part) return false;
      const n = normalizeText(part);
      if (
        n === 'مشتركه' ||
        n === 'مشتركة' ||
        n === 'فعاليه مشتركه' ||
        n === 'فعاليه مشتركة' ||
        n === 'الفعاليه المشتركه' ||
        n === 'فعاليه ترفيهيه' ||
        n === 'ترفيهيه' ||
        n === 'فعاليه ادمن' ||
        n === 'ادمن' ||
        n === 'admin'
      ) {
        return false;
      }
      return true;
    });

  const expanded = [];
  for (const part of initialParts) {
    expanded.push(...splitGluedKnownEvents(part));
  }
  return expanded;
}

function isSamePerson(a, b) {
  const ka = normalizeText(a);
  const kb = normalizeText(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;

  const tokensA = ka.split(' ').filter(Boolean);
  const tokensB = kb.split(' ').filter(Boolean);

  if (tokensA.length === tokensB.length) {
    return tokensA.every((t, i) => t === tokensB[i]);
  }
  if (tokensA.length === 1) return tokensB.includes(tokensA[0]);
  if (tokensB.length === 1) return tokensA.includes(tokensB[0]);
  return false;
}

function isInList(person, list) {
  return list.some((item) => isSamePerson(person, item));
}

function matchesAnyName(person, nameList) {
  return nameList.some((n) => isSamePerson(person, n));
}

function extractKnownNamesFromText(rawText) {
  const found = [];
  const candidates = [
    ...ALLOWED_ORGANIZERS,
    ...KURDO_NAMES,
    ...ABOOD_NAMES,
    ...HAIFA_NAMES,
  ];
  const nText = normalizeText(rawText);
  if (!nText) return found;

  for (const cand of candidates) {
    const nCand = normalizeText(cand);
    if (!nCand) continue;
    const escaped = nCand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, 'u');
    if (regex.test(nText) && !isInList(cand, found)) {
      found.push(cand);
    }
  }
  return found;
}

function splitPeople(rawValue) {
  if (!rawValue) return [];
  const rawStr = String(rawValue).trim();
  if (!rawStr) return [];

  const parts = rawStr
    .split(/[,،+|&/\n]+/u)
    .map((p) => cleanName(p))
    .filter(
      (p) =>
        p.length > 0 &&
        ![
          'لا يوجد',
          'لايوجد',
          'بدون',
          'مافي',
          'ما في',
          'فاضي',
          'لا شيء',
          'لاشيء',
          '-',
          'none',
        ].includes(normalizeText(p))
    );

  const result = [];
  for (const part of parts) {
    const knownInPart = extractKnownNamesFromText(part);
    if (knownInPart.length > 1) {
      for (const kName of knownInPart) {
        if (!isInList(kName, result)) result.push(kName);
      }
    } else if (!isInList(part, result)) {
      result.push(part);
    }
  }
  return result;
}

function extractFieldValue(line, keywordRegex) {
  const str = String(line || '').trim();
  if (str.includes(':')) {
    return str.split(':').slice(1).join(':').trim();
  }
  const nLine = normalizeText(str);
  return nLine.replace(keywordRegex, '').trim();
}

function isEventNameLine(line) {
  const n = normalizeText(line);
  return n.includes('اسم فعاليه') || n.includes('اسم الفعاليه');
}

function isHeaderCategoryLine(line) {
  const n = normalizeText(line);
  if (isEventNameLine(line)) return false;
  return (
    n.startsWith('فعاليه ') ||
    n.startsWith('الفعاليه ') ||
    n === 'فعاليه' ||
    n === 'الفعاليه' ||
    n === 'مشتركه' ||
    n === 'مشتركة' ||
    n === 'ادمن' ||
    n === 'admin'
  );
}

function isDateLine(line) {
  const n = normalizeText(line);
  return n.startsWith('تاريخ') || n.includes('تاريخ');
}

function isParticipantsCountLine(line) {
  const n = normalizeText(line);
  return n.includes('عدد مشاركين') || n.includes('عدد المشاركين');
}

function isLeadershipLine(line) {
  const n = normalizeText(line);
  return (
    n.startsWith('قياده') || n.includes('قياده') || n.includes('القياده')
  );
}

function isOrganizationLine(line) {
  const n = normalizeText(line);
  return (
    n.startsWith('تنظيم') || n.includes('تنظيم') || n.includes('التنظيم')
  );
}

function isSupervisionLine(line) {
  const n = normalizeText(line);
  return (
    n.startsWith('اشراف') || n.includes('اشراف') || n.includes('الاشراف')
  );
}

function isParticipantsHeader(line) {
  const n = normalizeText(line);
  return n.includes('اسماء المشاركين') || n.includes('اسم المشاركين');
}

function isAnyKnownSectionLine(line) {
  return (
    isEventNameLine(line) ||
    isHeaderCategoryLine(line) ||
    isDateLine(line) ||
    isParticipantsCountLine(line) ||
    isLeadershipLine(line) ||
    isOrganizationLine(line) ||
    isSupervisionLine(line) ||
    isParticipantsHeader(line) ||
    String(line || '').trim().startsWith('@')
  );
}

function parseReport(content) {
  const lines = String(content || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let eventsList = [];
  let dateValue = null;
  let declaredParticipantsCount = null;
  let leadershipList = [];
  let rawOrganizersList = [];
  let rawSupervisionList = [];
  let participantsNames = [];
  let isJointFaction = false;
  let isJointAdmin = false;

  let activeSection = null;

  for (const line of lines) {
    const nLine = normalizeText(line);

    if (
      nLine.includes('مشتركه') ||
      nLine.includes('مشتركة') ||
      nLine.includes('فصائل') ||
      nLine.includes('فصيل')
    ) {
      isJointFaction = true;
    }

    if (
      nLine.includes('ادمن') ||
      /\badmin\b/i.test(nLine) ||
      nLine.includes('اداره')
    ) {
      isJointAdmin = true;
    }

    if (isParticipantsHeader(line)) {
      activeSection = 'participants';
      const afterColon = line.includes(':')
        ? line.split(':').slice(1).join(':').trim()
        : '';
      if (afterColon) {
        participantsNames.push(...splitPeople(afterColon));
      }
      continue;
    }

    if (isEventNameLine(line)) {
      activeSection = 'events';
      const rawEvents = line.includes(':')
        ? line.split(':').slice(1).join(':').trim()
        : cleanName(line).replace(/^.*اسم\s*(?:ال)?فعال[ييه]ة?\s*/iu, '').trim();
      eventsList.push(...extractEventsList(rawEvents));
      continue;
    }

    if (isHeaderCategoryLine(line)) {
      activeSection = null;
      continue;
    }

    if (isDateLine(line)) {
      activeSection = null;
      const val = extractFieldValue(line, /^(?:ال)?تاريخ\s*/iu);
      if (val) dateValue = val;
      continue;
    }

    if (isParticipantsCountLine(line)) {
      activeSection = null;
      const numMatch = line.match(/\d+/);
      if (numMatch) {
        declaredParticipantsCount = parseInt(numMatch[0], 10);
      }
      continue;
    }

    if (isLeadershipLine(line)) {
      activeSection = 'leader';
      const rawLeader = extractFieldValue(line, /^(?:ال)?قياده\s*/iu);
      leadershipList.push(...splitPeople(rawLeader));
      continue;
    }

    if (isOrganizationLine(line)) {
      activeSection = 'org';
      const rawOrg = extractFieldValue(line, /^(?:ال)?تنظيم\s*/iu);
      rawOrganizersList.push(...splitPeople(rawOrg));
      continue;
    }

    if (isSupervisionLine(line)) {
      activeSection = 'sup';
      const rawSup = extractFieldValue(line, /^(?:ال)?اشراف\s*/iu);
      rawSupervisionList.push(...splitPeople(rawSup));
      continue;
    }

    if (isAnyKnownSectionLine(line)) {
      activeSection = null;
      continue;
    }

    if (activeSection === 'events') {
      const cleanedContinuation = cleanName(line);
      if (
        cleanedContinuation &&
        eventsList.length > 0 &&
        !line.trim().startsWith('+')
      ) {
        const merged = `${eventsList[eventsList.length - 1]} ${cleanedContinuation}`.trim();
        const reSplit = splitGluedKnownEvents(merged);
        if (reSplit.length > 1) {
          eventsList.splice(eventsList.length - 1, 1, ...reSplit);
        } else {
          eventsList[eventsList.length - 1] = merged;
        }
      } else {
        eventsList.push(...extractEventsList(line));
      }
    } else if (activeSection === 'leader') {
      leadershipList.push(...splitPeople(line));
    } else if (activeSection === 'org') {
      rawOrganizersList.push(...splitPeople(line));
    } else if (activeSection === 'sup') {
      rawSupervisionList.push(...splitPeople(line));
    } else if (activeSection === 'participants') {
      const cleaned = cleanName(line);
      if (cleaned) participantsNames.push(cleaned);
    }
  }

  const kurdoInParticipants = participantsNames.find((p) =>
    matchesAnyName(p, KURDO_NAMES)
  );
  const aboodInParticipants = participantsNames.find((p) =>
    matchesAnyName(p, ABOOD_NAMES)
  );

  const kurdoIsLeader =
    kurdoInParticipants && isInList(kurdoInParticipants, leadershipList);
  const aboodIsLeader =
    aboodInParticipants && isInList(aboodInParticipants, leadershipList);

  const supervisionList = [];
  const extraOrganizersFromAbood = [];

  for (const sup of rawSupervisionList) {
    if (!isInList(sup, leadershipList) && !isInList(sup, supervisionList)) {
      supervisionList.push(sup);
    }
  }

  if (kurdoInParticipants && aboodInParticipants) {
    if (!kurdoIsLeader && !isInList(kurdoInParticipants, supervisionList)) {
      supervisionList.push(kurdoInParticipants);
    }
    if (!aboodIsLeader) extraOrganizersFromAbood.push(aboodInParticipants);
  } else {
    if (
      kurdoInParticipants &&
      !kurdoIsLeader &&
      !isInList(kurdoInParticipants, supervisionList)
    ) {
      supervisionList.push(kurdoInParticipants);
    }
    if (
      aboodInParticipants &&
      !aboodIsLeader &&
      !isInList(aboodInParticipants, supervisionList)
    ) {
      supervisionList.push(aboodInParticipants);
    }
  }

  const organizersList = [];
  for (const org of rawOrganizersList) {
    if (isInList(org, leadershipList)) continue;
    if (isInList(org, supervisionList)) continue;
    if (!isInList(org, organizersList)) {
      organizersList.push(org);
    }
  }

  for (const extraOrg of extraOrganizersFromAbood) {
    if (!isInList(extraOrg, organizersList)) {
      organizersList.push(extraOrg);
    }
  }

  return {
    eventsList,
    eventsCount: eventsList.length,
    dateValue,
    declaredParticipantsCount,
    leadershipList,
    rawOrganizersList,
    organizersList,
    rawSupervisionList,
    supervisionList,
    participantsNames,
    kurdoInParticipants,
    aboodInParticipants,
    kurdoIsLeader,
    aboodIsLeader,
    isJointFaction,
    isJointAdmin,
  };
}

function validateReport(parsed) {
  const errors = [];

  if (parsed.eventsCount === 0) {
    errors.push('لم يتم العثور على أسماء فعاليات صحيحة في خانة اسم فعالية.');
  }
  if (!parsed.dateValue) {
    errors.push('خانة تاريخ مفقودة أو فارغة.');
  }
  if (
    parsed.declaredParticipantsCount === null ||
    parsed.declaredParticipantsCount <= 0
  ) {
    errors.push('خانة عدد مشاركين غير موجودة أو غير صحيحة.');
  }
  if (parsed.leadershipList.length === 0) {
    errors.push('خانة قيادة مفقودة أو فارغة.');
  }
  if (parsed.participantsNames.length === 0) {
    errors.push('قسم اسماء المشاركين فارغ أو غير موجود.');
  }
  if (
    parsed.declaredParticipantsCount !== null &&
    parsed.participantsNames.length > 0 &&
    parsed.declaredParticipantsCount !== parsed.participantsNames.length
  ) {
    errors.push(
      `عدد المشاركين (${parsed.declaredParticipantsCount}) لا يطابق عدد الأسماء (${parsed.participantsNames.length}).`
    );
  }

  if (parsed.kurdoInParticipants && !parsed.kurdoIsLeader) {
    const kurdoListedInSup = isInList(
      parsed.kurdoInParticipants,
      parsed.rawSupervisionList
    );
    if (!kurdoListedInSup) {
      errors.push(
        `كوردو (${parsed.kurdoInParticipants}) موجود بالمشاركة وغير مكتوب في خانة اشراف.`
      );
    }
  }

  if (parsed.aboodInParticipants && !parsed.aboodIsLeader) {
    const aboodListedInSup = isInList(
      parsed.aboodInParticipants,
      parsed.rawSupervisionList
    );
    const aboodListedInOrg = isInList(
      parsed.aboodInParticipants,
      parsed.rawOrganizersList
    );
    if (!aboodListedInSup && !aboodListedInOrg) {
      errors.push(
        `عبوود (${parsed.aboodInParticipants}) موجود بالمشاركة وغير مكتوب في خانة اشراف.`
      );
    }
  }

  for (const sup of parsed.rawSupervisionList) {
    const isAllowedSup = matchesAnyName(sup, ALLOWED_SUPERVISORS);
    if (!isAllowedSup) {
      errors.push(
        `خانة اشراف مخصصة للإدارة المعتمدة فقط، ولا يُسمح بوضع (${sup}).`
      );
    }
  }

  for (const participant of parsed.participantsNames) {
    if (isInList(participant, parsed.leadershipList)) continue;
    if (isInList(participant, parsed.supervisionList)) continue;

    const isAllowedOrg = ALLOWED_ORGANIZERS.some((allowedOrg) =>
      isSamePerson(participant, allowedOrg)
    );
    if (isAllowedOrg && !isInList(participant, parsed.organizersList)) {
      errors.push(
        `الاسم (${participant}) من المنظمين المعتمدين وموجود في المشاركين، فيجب إضافته في خانة تنظيم.`
      );
    }
  }

  for (const org of parsed.organizersList) {
    if (!isInList(org, parsed.participantsNames)) {
      errors.push(`المنظم (${org}) يجب أن يكون مكتوباً ضمن اسماء المشاركين.`);
    }
  }

  return { isValid: errors.length === 0, errors };
}

function adjustStat(bucket, displayName, delta) {
  const existingKey = Object.keys(bucket).find((k) =>
    isSamePerson(bucket[k].name || k, displayName)
  );
  if (existingKey) {
    const nextVal = Math.max(0, Number(bucket[existingKey].count || 0) + delta);
    bucket[existingKey].count = nextVal;
    return;
  }
  if (delta > 0) {
    const key = normalizeText(displayName);
    bucket[key] = { name: displayName, count: delta };
  }
}

function adjustEventCount(eventCountsBucket, rawEventName, delta) {
  const canonical = canonicalEventName(rawEventName);
  if (!canonical) return;
  const key = normalizeText(canonical);
  if (!key) return;
  if (!eventCountsBucket[key]) {
    if (delta <= 0) return;
    eventCountsBucket[key] = { name: canonical, count: 0 };
  }
  eventCountsBucket[key].count = Math.max(
    0,
    Number(eventCountsBucket[key].count || 0) + delta
  );
}

function applyParsedReportToStats(
  stats,
  parsed,
  reportMessageId,
  botReplyMessageId = null
) {
  for (const leader of parsed.leadershipList) {
    adjustStat(stats.leadership, leader, parsed.eventsCount);
  }
  for (const organizer of parsed.organizersList) {
    adjustStat(stats.organization, organizer, parsed.eventsCount);
  }
  for (const supervisor of parsed.supervisionList) {
    adjustStat(stats.supervision, supervisor, parsed.eventsCount);
  }
  for (const evName of parsed.eventsList) {
    adjustEventCount(stats.eventCounts, evName, 1);
  }

  if (parsed.isJointFaction) {
    stats.jointFactions =
      Number(stats.jointFactions || 0) + parsed.eventsCount;
  }
  if (parsed.isJointAdmin) {
    stats.jointAdmin = Number(stats.jointAdmin || 0) + parsed.eventsCount;
  }

  if (!stats.appliedReports || typeof stats.appliedReports !== 'object') {
    stats.appliedReports = {};
  }

  stats.appliedReports[String(reportMessageId)] = {
    reportMessageId: String(reportMessageId),
    botReplyMessageId: botReplyMessageId ? String(botReplyMessageId) : null,
    eventsList: parsed.eventsList,
    eventsCount: parsed.eventsCount,
    leadershipList: parsed.leadershipList,
    organizersList: parsed.organizersList,
    supervisionList: parsed.supervisionList,
    isJointFaction: Boolean(parsed.isJointFaction),
    isJointAdmin: Boolean(parsed.isJointAdmin),
    appliedAt: new Date().toISOString(),
  };
}

function revertAppliedReportFromStats(stats, reportMessageId) {
  if (!stats.appliedReports || typeof stats.appliedReports !== 'object') {
    return null;
  }

  const targetKey = String(reportMessageId);
  let record = stats.appliedReports[targetKey] || null;
  let matchedKey = record ? targetKey : null;

  if (!record) {
    for (const [k, rec] of Object.entries(stats.appliedReports)) {
      if (rec && String(rec.botReplyMessageId) === targetKey) {
        record = rec;
        matchedKey = k;
        break;
      }
    }
  }

  if (!record || !matchedKey) return null;

  const count = Number(record.eventsCount || 0);
  for (const leader of record.leadershipList || []) {
    adjustStat(stats.leadership, leader, -count);
  }
  for (const organizer of record.organizersList || []) {
    adjustStat(stats.organization, organizer, -count);
  }
  for (const supervisor of record.supervisionList || []) {
    adjustStat(stats.supervision, supervisor, -count);
  }
  for (const evName of record.eventsList || []) {
    adjustEventCount(stats.eventCounts, evName, -1);
  }

  if (record.isJointFaction) {
    stats.jointFactions = Math.max(0, Number(stats.jointFactions || 0) - count);
  }
  if (record.isJointAdmin) {
    stats.jointAdmin = Math.max(0, Number(stats.jointAdmin || 0) - count);
  }

  delete stats.appliedReports[matchedKey];
  return record;
}

function getEventCountByKey(eventCountsBucket, eventKey) {
  const targetNorm = normalizeText(eventKey);
  let total = 0;
  for (const item of Object.values(eventCountsBucket || {})) {
    const itemNorm = normalizeText(item.name || '');
    if (itemNorm === targetNorm || canonicalEventName(item.name) === eventKey) {
      total += Number(item.count || 0);
    }
  }
  return total;
}

function buildEventDetailsLines(eventCountsBucket) {
  const bucket =
    eventCountsBucket && typeof eventCountsBucket === 'object'
      ? eventCountsBucket
      : {};

  const lines = [];
  const usedNorms = new Set();

  for (const known of KNOWN_EVENT_LABELS) {
    const count = getEventCountByKey(bucket, known.key);
    lines.push(`- ${known.label}: ${count}`);
    usedNorms.add(normalizeText(known.key));
  }

  for (const item of Object.values(bucket)) {
    const name = String(item.name || '').trim();
    const norm = normalizeText(name);
    if (!name || !norm || usedNorms.has(norm)) continue;
    const isKnown = KNOWN_EVENT_LABELS.some(
      (k) => normalizeText(k.key) === norm || canonicalEventName(name) === k.key
    );
    if (!isKnown) {
      lines.push(`- 🎮 ${name}: ${Number(item.count || 0)}`);
      usedNorms.add(norm);
    }
  }

  return lines.join('\n');
}

function sumForPerson(bucket, personName) {
  let total = 0;
  for (const item of Object.values(bucket)) {
    if (isSamePerson(item.name || '', personName)) {
      total += Number(item.count || 0);
    }
  }
  return total;
}

function getEvaluationByLeadership(
  leadershipCount,
  personName,
  customEvaluations
) {
  if (customEvaluations && typeof customEvaluations === 'object') {
    const matchedKey = Object.keys(customEvaluations).find((k) =>
      isSamePerson(k, personName)
    );
    if (matchedKey && customEvaluations[matchedKey]) {
      return String(customEvaluations[matchedKey]);
    }
  }

  const count = Number(leadershipCount || 0);
  if (count <= 10) return 'ضعيف';
  if (count <= 15) return 'جيد';
  if (count <= 20) return 'جيد جداً';
  return 'ممتاز';
}

function buildSimpleStatsMessage(stats) {
  const allNames = [];

  const pushUnique = (name) => {
    if (!name) return;
    const exists = allNames.some((n) => isSamePerson(n, name));
    if (!exists) allNames.push(name);
  };

  for (const item of Object.values(stats.leadership)) pushUnique(item.name);
  for (const item of Object.values(stats.organization)) pushUnique(item.name);
  for (const item of Object.values(stats.supervision)) pushUnique(item.name);

  if (allNames.length === 0) {
    return 'لا توجد إحصائيات مسجلة حالياً.';
  }

  const rows = allNames.map((name, idx) => {
    const lead = sumForPerson(stats.leadership, name);
    const org = sumForPerson(stats.organization, name);
    const sup = sumForPerson(stats.supervision, name);
    return `${idx + 1}. ${name} | قيادة: ${lead} | تنظيم: ${org} | إشراف: ${sup}`;
  });

  const totalLeadershipEvents = Object.values(stats.leadership).reduce(
    (acc, item) => acc + Number(item.count || 0),
    0
  );

  return (
    `إحصائيات الفعاليات:\n\n` +
    rows.join('\n') +
    `\n\nإجمالي فعاليات القيادة: ${totalLeadershipEvents}` +
    `\nمع الفصائل: ${Number(stats.jointFactions || 0)}` +
    `\nمع الإدارة (Admin): ${Number(stats.jointAdmin || 0)}`
  );
}

function buildWeeklyAdminReport(stats) {
  const kurdoLead = sumForPerson(stats.leadership, 'Kurdo ali');
  const kurdoSup = sumForPerson(stats.supervision, 'Kurdo ali');

  const aboodLead = sumForPerson(stats.leadership, 'Dr Abood');
  const aboodSup = sumForPerson(stats.supervision, 'Dr Abood');
  const aboodEval = getEvaluationByLeadership(
    aboodLead,
    'Dr Abood',
    stats.customEvaluations
  );

  const haifaLead = sumForPerson(stats.leadership, 'Queen Haifa');
  const haifaSup = sumForPerson(stats.supervision, 'Queen Haifa');
  const haifaEval = getEvaluationByLeadership(
    haifaLead,
    'Queen Haifa',
    stats.customEvaluations
  );

  const departedList = Array.isArray(stats.weeklyDeparted)
    ? stats.weeklyDeparted
    : [];

  const isAdminPerson = (name) =>
    matchesAnyName(name, KURDO_NAMES) ||
    matchesAnyName(name, ABOOD_NAMES) ||
    matchesAnyName(name, HAIFA_NAMES);

  const baseDisplayMembers = ALLOWED_ORGANIZERS.filter(
    (n) =>
      normalizeText(n) !== 'doctor abdullah' && !matchesAnyName(n, HAIFA_NAMES)
  );
  const memberNames = [...baseDisplayMembers];

  if (Array.isArray(stats.newMembers)) {
    for (const extra of stats.newMembers) {
      if (!isAdminPerson(extra) && !isInList(extra, memberNames)) {
        memberNames.push(extra);
      }
    }
  }

  for (const dep of departedList) {
    if (!isAdminPerson(dep) && !isInList(dep, memberNames)) {
      memberNames.push(dep);
    }
  }

  for (const item of Object.values(stats.leadership)) {
    if (!isAdminPerson(item.name) && !isInList(item.name, memberNames)) {
      memberNames.push(item.name);
    }
  }
  for (const item of Object.values(stats.organization)) {
    if (!isAdminPerson(item.name) && !isInList(item.name, memberNames)) {
      memberNames.push(item.name);
    }
  }

  const membersBlocks = memberNames.map((rawMember) => {
    const lead = sumForPerson(stats.leadership, rawMember);
    const org = sumForPerson(stats.organization, rawMember);

    let evalText = getEvaluationByLeadership(
      lead,
      rawMember,
      stats.customEvaluations
    );
    const hasCustom =
      stats.customEvaluations &&
      Object.keys(stats.customEvaluations).some(
        (k) => isSamePerson(k, rawMember) && stats.customEvaluations[k]
      );
    if (!hasCustom && isInList(rawMember, departedList)) {
      evalText = 'غادر';
    }

    const displayName = ALLOWED_ORGANIZERS.some((a) => isSamePerson(a, rawMember))
      ? rawMember
          .split(' ')
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' ')
      : rawMember;

    return (
      `${displayName}\n` +
      `👑 القياده: ${lead}\n` +
      `🎉 تنظيم: ${org}\n` +
      `⭐ التقييم: ${evalText}`
    );
  });

  const currentWeekEvents = Object.values(stats.leadership).reduce(
    (acc, item) => acc + Number(item.count || 0),
    0
  );
  const lastWeekEvents = Number(stats.lastWeekEvents ?? 184);
  const jointFactions = Number(stats.jointFactions || 0);
  const jointAdmin = Number(stats.jointAdmin || 0);
  const eventDetailsText = buildEventDetailsLines(stats.eventCounts);

  const newMembersText =
    Array.isArray(stats.newMembers) && stats.newMembers.length > 0
      ? stats.newMembers.join('\n')
      : 'لا يوجد';

  const leftMembersText =
    departedList.length > 0
      ? departedList.join('\n')
      : Array.isArray(stats.leftMembers) && stats.leftMembers.length > 0
      ? stats.leftMembers.join('\n')
      : 'لا يوجد';

  return (
    `👑التقرير الاداري\n\n` +
    `Kurdo ali\n` +
    `👑 القياده: ${kurdoLead}\n` +
    `🎉 اشراف: ${kurdoSup}\n\n` +
    `---------------\n` +
    `ادارة فريق فعاليات\n` +
    `ـــــــــــــــــــــــــــــ\n\n` +
    `Dr Abood\n` +
    `👑 القياده: ${aboodLead}\n` +
    `🎉 اشراف: ${aboodSup}\n` +
    `⭐ التقييم: ${aboodEval}\n\n` +
    `Queen Haifa\n` +
    `👑 القياده: ${haifaLead}\n` +
    `🎉 اشراف: ${haifaSup}\n` +
    `⭐ التقييم: ${haifaEval}\n\n` +
    `--------------------------------\n\n` +
    `الاعضاء:\n` +
    `------------------------\n\n` +
    `${membersBlocks.join('\n\n')}\n\n` +
    `اعضاء جدد:\n` +
    `${newMembersText}\n\n` +
    `المغادرون\n\n` +
    `${leftMembersText}\n\n` +
    `🤝 الفعاليات المشتركة\n` +
    `▫️ مع الفصائل: ${jointFactions}\n` +
    `▫️ مع الإدارة (Admin): ${jointAdmin}\n\n` +
    `📋 التفاصيل:\n` +
    `${eventDetailsText}\n\n` +
    `عدد فعاليات هاد الاسبوع:${currentWeekEvents}\n\n` +
    `عدد فعاليات أسبوع الماضي: ${lastWeekEvents}\n\n` +
    `🌟 ختام التقرير\n\n` +
    `ونسعى خلال الفترة المقبلة إلى تطوير الأداء، ورفع مستوى الإنجاز، وتعزيز روح التعاون والعمل الجماعي، بما يحقق المزيد من النجاحات والإنجازات لفريق الفعاليات الطبية.\n\n` +
    `معًا نحو مزيدٍ من التميز والنجاح.`
  );
}

function createArchiveEntry(stats) {
  const currentWeekEvents = Object.values(stats.leadership).reduce(
    (acc, item) => acc + Number(item.count || 0),
    0
  );

  return {
    archivedAt: new Date().toISOString(),
    weekEvents: currentWeekEvents,
    lastWeekEvents: Number(stats.lastWeekEvents ?? 184),
    jointFactions: Number(stats.jointFactions || 0),
    jointAdmin: Number(stats.jointAdmin || 0),
    leadership: stats.leadership || {},
    organization: stats.organization || {},
    supervision: stats.supervision || {},
    eventCounts: stats.eventCounts || {},
    newMembers: Array.isArray(stats.newMembers) ? [...stats.newMembers] : [],
    departedMembers: Array.isArray(stats.weeklyDeparted)
      ? [...stats.weeklyDeparted]
      : [],
    customEvaluations:
      stats.customEvaluations && typeof stats.customEvaluations === 'object'
        ? { ...stats.customEvaluations }
        : {},
    reportText: buildWeeklyAdminReport(stats),
  };
}

function formatAcceptedReply(parsed) {
  let replyText =
    `تم اعتماد التقرير واحتساب (${parsed.eventsCount}) فعاليات:\n` +
    `- الفعاليات: ${parsed.eventsList.join(' + ')}\n` +
    `- القيادة (${parsed.leadershipList.join('، ')}): +${parsed.eventsCount}`;

  if (parsed.organizersList.length > 0) {
    replyText += `\n- التنظيم (${parsed.organizersList.join('، ')}): +${parsed.eventsCount}`;
  }
  if (parsed.supervisionList.length > 0) {
    replyText += `\n- الإشراف (${parsed.supervisionList.join('، ')}): +${parsed.eventsCount}`;
  }
  if (parsed.isJointFaction) {
    replyText += `\n- مع الفصائل: +${parsed.eventsCount}`;
  }
  if (parsed.isJointAdmin) {
    replyText += `\n- مع الإدارة (Admin): +${parsed.eventsCount}`;
  }

  return replyText;
}

async function sendChunked(sendFn, text) {
  const str = String(text || '');
  if (!str) return null;

  const MAX_LEN = 1900;
  if (str.length <= MAX_LEN) {
    return await sendFn(str);
  }

  const lines = str.split('\n');
  const chunks = [];
  let current = '';

  for (const line of lines) {
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length > MAX_LEN) {
      if (current) chunks.push(current);
      if (line.length > MAX_LEN) {
        for (let i = 0; i < line.length; i += MAX_LEN) {
          chunks.push(line.slice(i, i + MAX_LEN));
        }
        current = '';
      } else {
        current = line;
      }
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);

  let firstSent = null;
  for (let i = 0; i < chunks.length; i++) {
    const part = chunks[i];
    if (i === 0) {
      firstSent = await sendFn(part);
    } else {
      await sendFn(part);
    }
  }
  return firstSent;
}

async function safeReply(message, text) {
  try {
    return await sendChunked((chunk) => message.reply(chunk), text);
  } catch (err) {
    console.error('Reply error:', err.message || err);
    try {
      return await sendChunked((chunk) => message.channel.send(chunk), text);
    } catch (err2) {
      console.error('Channel send error:', err2.message || err2);
      return null;
    }
  }
}

client.once(Events.ClientReady, async (c) => {
  console.log('Bot online:', c.user.tag);
  await loadStats();
});

client.on(Events.MessageDelete, async (deletedMessage) => {
  try {
    if (!deletedMessage || !deletedMessage.id) return;
    const stats = await loadStats();
    const reverted = revertAppliedReportFromStats(stats, deletedMessage.id);
    if (reverted) {
      await saveStats(stats);
    }
  } catch (err) {
    console.error('MessageDelete handler error:', err);
  }
});

client.on(Events.MessageCreate, async (message) => {
  try {
    if (message.author.bot) return;

    const rawTrimmed = String(message.content || '').trim();
    const cmd = normalizeText(rawTrimmed);
    const isOwner = message.author.id === OWNER_ID;

    if (
      cmd.startsWith('!حذف التقرير') ||
      cmd.startsWith('حذف التقرير')
    ) {
      if (!isOwner) return;
      const refMsgId = message.reference?.messageId;
      if (!refMsgId) {
        await safeReply(
          message,
          'ردّ على رسالة التقرير أو على رسالة البوت المعتمدة واكتب `!حذف التقرير`.'
        );
        return;
      }
      const stats = await loadStats();
      const reverted = revertAppliedReportFromStats(stats, refMsgId);
      if (!reverted) {
        await safeReply(
          message,
          'لم يتم العثور على تقرير مسجل بهذه الرسالة.'
        );
        return;
      }
      await saveStats(stats);
      await safeReply(
        message,
        `تم حذف التقرير وإرجاع (${reverted.eventsCount}) فعاليات وكل ما أضيف منها.`
      );
      return;
    }

    if (
      cmd.startsWith('!تعديل التقرير') ||
      cmd.startsWith('تعديل التقرير')
    ) {
      if (!isOwner) return;
      const refMsgId = message.reference?.messageId;
      if (!refMsgId) {
        await safeReply(
          message,
          'ردّ على رسالة التقرير أو رسالة البوت المعتمدة واكتب `!تعديل التقرير` متبوعاً بالتقرير الجديد في الأسطر التالية.'
        );
        return;
      }
      const newReportBody = rawTrimmed
        .replace(/^!?\s*تعديل\s*التقرير\s*/iu, '')
        .trim();
      if (!newReportBody) {
        await safeReply(
          message,
          'اكتب نص التقرير الجديد بعد `!تعديل التقرير`.'
        );
        return;
      }

      const parsedNew = parseReport(newReportBody);
      const validation = validateReport(parsedNew);
      if (!validation.isValid) {
        await safeReply(
          message,
          'التقرير الجديد غير مكتمل أو مخالف للشروط:\n' +
            validation.errors.map((e) => '- ' + e).join('\n')
        );
        return;
      }

      const stats = await loadStats();
      const reverted = revertAppliedReportFromStats(stats, refMsgId);
      if (!reverted) {
        await safeReply(
          message,
          'لم يتم العثور على تقرير سابق مرتبط بهذه الرسالة لتعديله.'
        );
        return;
      }

      const targetReportId = reverted.reportMessageId || refMsgId;
      const sentReply = await safeReply(
        message,
        'تم تحديث التقرير بنجاح:\n' + formatAcceptedReply(parsedNew)
      );
      applyParsedReportToStats(
        stats,
        parsedNew,
        targetReportId,
        sentReply ? sentReply.id : null
      );
      await saveStats(stats);
      return;
    }

    if (cmd.includes('التقرير الاسبوعي')) {
      if (!isOwner) return;
      const stats = await loadStats();
      const reportText = buildWeeklyAdminReport(stats);
      await safeReply(message, reportText);
      return;
    }

    if (cmd.includes('احصائيات') || cmd.includes('احصاءات')) {
      if (!isOwner) return;
      const stats = await loadStats();
      const msgText = buildSimpleStatsMessage(stats);
      await safeReply(message, msgText);
      return;
    }

    if (cmd === '!الارشيف' || cmd === 'الارشيف' || cmd === '!ارشيف') {
      if (!isOwner) return;
      const stats = await loadStats();
      const list = Array.isArray(stats.archives) ? stats.archives : [];
      if (list.length === 0) {
        await safeReply(message, 'لا توجد أسابيع محفوظة في الأرشيف حالياً.');
        return;
      }

      const lines = list.slice(-10).map((entry, idx) => {
        const num = idx + 1;
        const dateStr = String(entry.archivedAt || '').slice(0, 10);
        const evCount = Number(entry.weekEvents || 0);
        const depCount = Array.isArray(entry.departedMembers)
          ? entry.departedMembers.length
          : 0;
        return `${num}. أسبوع (${dateStr}) | فعاليات القيادة: ${evCount} | مغادرون: ${depCount}`;
      });

      await safeReply(
        message,
        `الأرشيف المحفوظ (آخر ${lines.length}):\n\n` + lines.join('\n')
      );
      return;
    }

    if (
      cmd === '!ارشفه' ||
      cmd === 'ارشفه' ||
      cmd === '!اسبوع جديد' ||
      cmd === 'اسبوع جديد'
    ) {
      if (!isOwner) return;
      const stats = await loadStats();
      const entry = createArchiveEntry(stats);
      const updatedArchives = Array.isArray(stats.archives)
        ? [...stats.archives, entry]
        : [entry];

      const nextData = {
        leadership: {},
        organization: {},
        supervision: {},
        eventCounts: {},
        jointFactions: 0,
        jointAdmin: 0,
        lastWeekEvents: entry.weekEvents,
        newMembers: [],
        leftMembers: [],
        weeklyDeparted: [],
        customEvaluations: {},
        archives: updatedArchives,
        appliedReports: {},
      };

      await saveStats(nextData);
      await safeReply(
        message,
        `تمت أرشفة الأسبوع (${entry.weekEvents} فعالية) وبدء أسبوع جديد مع إزالة المغادرين وتحديث عدد فعاليات الأسبوع الماضي إلى (${entry.weekEvents}).`
      );
      return;
    }

    if (cmd === '!تصفير' || cmd === 'تصفير') {
      if (!isOwner) return;
      const current = await loadStats();
      const fresh = getDefaultData();
      fresh.archives = Array.isArray(current.archives) ? current.archives : [];
      await saveStats(fresh);
      await safeReply(
        message,
        'تم تصفير بيانات الأسبوع الحالي وإزالة المغادرين مع الإبقاء على الأرشيف.'
      );
      return;
    }

    if (cmd.startsWith('!عضو جديد ') || cmd.startsWith('عضو جديد ')) {
      if (!isOwner) return;
      const nameVal = cleanName(
        rawTrimmed.replace(/^!?\s*عضو\s*جديد\s*/iu, '')
      );
      if (!nameVal) {
        await safeReply(
          message,
          'اكتب اسم العضو الجديد بعد الأمر، مثال: `!عضو جديد فلان`'
        );
        return;
      }
      const stats = await loadStats();
      if (!isInList(nameVal, stats.newMembers)) {
        stats.newMembers.push(nameVal);
        await saveStats(stats);
      }
      await safeReply(
        message,
        `تمت إضافة (${nameVal}) إلى الأعضاء الجدد وإعطاؤه خانة كاملة ضمن الأعضاء.`
      );
      return;
    }

    if (cmd.startsWith('!مغادر ') || cmd.startsWith('مغادر ')) {
      if (!isOwner) return;
      const nameVal = cleanName(rawTrimmed.replace(/^!?\s*مغادر\s*/iu, ''));
      if (!nameVal) {
        await safeReply(
          message,
          'اكتب اسم المغادر بعد الأمر، مثال: `!مغادر فلان`'
        );
        return;
      }
      const stats = await loadStats();
      if (!isInList(nameVal, stats.weeklyDeparted)) {
        stats.weeklyDeparted.push(nameVal);
      }
      if (!isInList(nameVal, stats.leftMembers)) {
        stats.leftMembers.push(nameVal);
      }
      const evalKey = normalizeText(nameVal);
      const existingEvalKey = Object.keys(stats.customEvaluations).find((k) =>
        isSamePerson(k, nameVal)
      );
      if (!existingEvalKey) {
        stats.customEvaluations[evalKey] = 'غادر';
      }
      await saveStats(stats);
      await safeReply(
        message,
        `تم تسجيل (${nameVal}) كمغادر لهذا الأسبوع؛ ستُحسب فعالياته ويظهر بتقييم (غادر) هذا الأسبوع ثم يُزال في الأسبوع الجديد.`
      );
      return;
    }

    if (cmd.startsWith('!تقييم ') || cmd.startsWith('تقييم ')) {
      if (!isOwner) return;
      const rest = rawTrimmed.replace(/^!?\s*تقييم\s*/iu, '');
      const parts = rest.split(':');
      if (parts.length < 2) {
        await safeReply(
          message,
          'الصيغة الصحيحة: `!تقييم اسم العضو: نص التقييم`'
        );
        return;
      }
      const targetName = cleanName(parts[0]);
      const evalValue = parts.slice(1).join(':').trim();
      if (!targetName || !evalValue) {
        await safeReply(
          message,
          'الصيغة الصحيحة: `!تقييم اسم العضو: نص التقييم`'
        );
        return;
      }
      const stats = await loadStats();
      stats.customEvaluations[normalizeText(targetName)] = evalValue;
      if (
        normalizeText(evalValue).includes('غادر') &&
        !isInList(targetName, stats.weeklyDeparted)
      ) {
        stats.weeklyDeparted.push(targetName);
      }
      await saveStats(stats);
      await safeReply(
        message,
        `تم تحديث تقييم (${targetName}) إلى: ${evalValue}`
      );
      return;
    }

    if (cmd.startsWith('!اسبوع ماضي ') || cmd.startsWith('اسبوع ماضي ')) {
      if (!isOwner) return;
      const numMatch = rawTrimmed.match(/\d+/);
      if (!numMatch) {
        await safeReply(message, 'اكتب رقماً صحيحاً، مثال: `!اسبوع ماضي 184`');
        return;
      }
      const stats = await loadStats();
      stats.lastWeekEvents = parseInt(numMatch[0], 10);
      await saveStats(stats);
      await safeReply(
        message,
        `تم تحديث عدد فعاليات الأسبوع الماضي إلى: ${stats.lastWeekEvents}`
      );
      return;
    }

    const isTargetForum =
      !FORUM_CHANNEL_ID ||
      message.channel.id === FORUM_CHANNEL_ID ||
      message.channel.parentId === FORUM_CHANNEL_ID ||
      (message.channel.parent && message.channel.parent.id === FORUM_CHANNEL_ID);

    if (!isTargetForum) return;

    const looksLikeReport =
      isEventNameLine(message.content) ||
      cmd.includes('عدد مشاركين') ||
      cmd.includes('عدد المشاركين') ||
      isParticipantsHeader(message.content);

    if (!looksLikeReport) return;

    const parsed = parseReport(message.content);
    const validation = validateReport(parsed);

    if (!validation.isValid) {
      await safeReply(
        message,
        'التقرير غير مكتمل أو مخالف للشروط:\n' +
          validation.errors.map((e) => '- ' + e).join('\n')
      );
      return;
    }

    const stats = await loadStats();
    await message.react('✅').catch(() => {});
    const sentReply = await safeReply(message, formatAcceptedReply(parsed));
    applyParsedReportToStats(
      stats,
      parsed,
      message.id,
      sentReply ? sentReply.id : null
    );
    await saveStats(stats);
  } catch (err) {
    console.error('Message handler error:', err);
  }
});

if (!TOKEN || TOKEN === 'ضع_توكن_البوت_هنا') {
  console.error('DISCORD_TOKEN missing.');
  process.exit(1);
}

client.login(TOKEN);
