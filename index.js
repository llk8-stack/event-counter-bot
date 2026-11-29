const { Client, GatewayIntentBits, Events } = require('discord.js');
const fs = require('fs');

// ================== الإعدادات الأساسية ==================
const TOKEN = process.env.DISCORD_TOKEN || 'ضع_توكن_البوت_هنا';
const FORUM_CHANNEL_ID = process.env.FORUM_CHANNEL_ID || '1576403878126026828';
const DATA_FILE = './stats.json';

// أسماء/ألقاب القائد والنائب المسموح لهم في خانة الإشراف
const LEADERS_AND_DEPUTIES = [
  'kurdo ali',
  'kurdo',
  'dr abood',
  'abood',
];
// ========================================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

function loadStats() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(
      DATA_FILE,
      JSON.stringify({ leadership: {}, organization: {}, supervision: {} }, null, 2)
    );
  }
  const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  return {
    leadership: parsed.leadership || {},
    organization: parsed.organization || {},
    supervision: parsed.supervision || {},
  };
}

function saveStats(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// توحيد الحروف العربية (همزات، تاء مربوطة/هاء، ألف مقصورة) والمسافات
function normalizeArabicAndText(str) {
  return String(str || '')
    .replace(/<@!?(\d+)>/g, '$1')
    .toLowerCase()
    .replace(/[أإآا]/g, 'ا')
    .replace(/[ةه]/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s+@./-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanDisplayName(str) {
  return String(str || '')
    .replace(/<@!?(\d+)>/g, '$1')
    .replace(/[^\p{L}\p{N}\s+@./-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeKey(name) {
  return normalizeArabicAndText(name);
}

// تقسيم الأشخاص بدون تقطيع الأسماء الثنائية بالمسافة العادية
function splitPeople(rawValue) {
  if (!rawValue) return [];
  return String(rawValue)
    .split(/[,،+|&/\n]+/u)
    .map((p) => cleanDisplayName(p))
    .filter(
      (p) =>
        p.length > 0 &&
        !['لا يوجد', 'بدون', '-', 'none'].includes(normalizeKey(p))
    );
}

function isEventNameLine(line) {
  const n = normalizeArabicAndText(line);
  return n.includes('اسم فعاليه') || n.includes('اسم فعاليه') || n.startsWith('فعاليه');
}

function isParticipantsHeader(line) {
  const n = normalizeArabicAndText(line);
  return n.includes('اسماء المشاركين') || n.includes('اسم المشاركين');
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
  let organizersList = [];
  let supervisionList = [];
  let participantsNames = [];
  let readingParticipantsSection = false;

  for (const line of lines) {
    const nLine = normalizeArabicAndText(line);

    if (isParticipantsHeader(line)) {
      readingParticipantsSection = true;
      const afterColon = line.split(':').slice(1).join(':').trim();
      if (afterColon) {
        participantsNames.push(...splitPeople(afterColon));
      }
      continue;
    }

    if (readingParticipantsSection) {
      if (
        isEventNameLine(line) ||
        nLine.includes('تاريخ') ||
        nLine.includes('عدد مشاركين') ||
        nLine.includes('قياده') ||
        nLine.includes('تنظيم') ||
        nLine.includes('اشراف') ||
        line.startsWith('@')
      ) {
        readingParticipantsSection = false;
      } else {
        const cleaned = cleanDisplayName(line);
        if (cleaned) participantsNames.push(cleaned);
        continue;
      }
    }

    if (isEventNameLine(line)) {
      const rawEvents = line.includes(':')
        ? line.split(':').slice(1).join(':').trim()
        : nLine.replace(/^اسم\s*فعاليه\s*|^فعاليه\s*/, '').trim();

      eventsList = rawEvents
        .split('+')
        .map((e) => cleanDisplayName(e))
        .filter((e) => e.length > 0);
    } else if (nLine.includes('تاريخ')) {
      dateValue = line.split(':').slice(1).join(':').trim() || null;
    } else if (nLine.includes('عدد مشاركين')) {
      const numMatch = line.match(/\d+/);
      if (numMatch) {
        declaredParticipantsCount = parseInt(numMatch[0], 10);
      }
    } else if (nLine.includes('قياده')) {
      const rawLeader = line.split(':').slice(1).join(':').trim();
      leadershipList = splitPeople(rawLeader);
    } else if (nLine.includes('تنظيم')) {
      const rawOrg = line.split(':').slice(1).join(':').trim();
      organizersList = splitPeople(rawOrg);
    } else if (nLine.includes('اشراف')) {
      const rawSup = line.split(':').slice(1).join(':').trim();
      supervisionList = splitPeople(rawSup);
    }
  }

  return {
    eventsList,
    eventsCount: eventsList.length,
    dateValue,
    declaredParticipantsCount,
    leadershipList,
    organizersList,
    supervisionList,
    participantsNames,
  };
}

function validateReport(parsed) {
  const errors = [];

  if (parsed.eventsCount === 0) {
    errors.push(
      'لم يتم العثور على أسماء فعاليات صحيحة في خانة `اسم فعالية:` (افصل الفعاليات بـ `+` إن كانت متعددة).'
    );
  }

  if (!parsed.dateValue) {
    errors.push('خانة `تاريخ:` مفقودة أو فارغة.');
  }

  if (
    parsed.declaredParticipantsCount === null ||
    parsed.declaredParticipantsCount <= 0
  ) {
    errors.push('خانة `عدد مشاركين:` غير موجودة أو غير صحيحة.');
  }

  if (parsed.leadershipList.length === 0) {
    errors.push('خانة `قيادة:` مفقودة أو فارغة.');
  }

  if (parsed.organizersList.length === 0) {
    errors.push('خانة `تنظيم` مفقودة أو فارغة.');
  }

  if (parsed.participantsNames.length === 0) {
    errors.push('قسم `اسماء المشاركين` فارغ أو غير موجود.');
  }

  if (
    parsed.declaredParticipantsCount !== null &&
    parsed.participantsNames.length > 0 &&
    parsed.declaredParticipantsCount !== parsed.participantsNames.length
  ) {
    errors.push(
      `عدد المشاركين المذكور (${parsed.declaredParticipantsCount}) لا يطابق عدد الأسماء المكتوبة (${parsed.participantsNames.length}).`
    );
  }

  const normalizedParticipants = new Set(
    parsed.participantsNames.map(normalizeKey)
  );

  // الإشراف يجب أن يكون ضمن اسماء المشاركين (أما القيادة فلا يُشترط وجودها في المشاركين)
  for (const sup of parsed.supervisionList) {
    if (!normalizedParticipants.has(normalizeKey(sup))) {
      errors.push(
        `الشخص المذكور في الإشراف (${sup}) يجب أن يكون مكتوباً أيضاً ضمن \`اسماء المشاركين\`.`
      );
    }
  }

  // التنظيم يجب أن يكون ضمن اسماء المشاركين
  for (const org of parsed.organizersList) {
    if (!normalizedParticipants.has(normalizeKey(org))) {
      errors.push(
        `المنظم (${org}) يجب أن يكون مكتوباً أيضاً ضمن \`اسماء المشاركين\`.`
      );
    }
  }

  // الإشراف مقتصر على القائد أو النائب
  for (const sup of parsed.supervisionList) {
    const normalizedSup = normalizeKey(sup);
    const isAllowedSupervisor = LEADERS_AND_DEPUTIES.some((roleName) =>
      normalizedSup.includes(normalizeKey(roleName))
    );
    if (!isAllowedSupervisor) {
      errors.push(
        `خانة \`اشراف\` مخصصة للقائد أو النائب فقط؛ الاسم (${sup}) غير مطابق للقائد أو النائب.`
      );
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

function addStat(bucket, displayName, count) {
  const key = normalizeKey(displayName);
  if (!bucket[key]) {
    bucket[key] = { name: displayName, count: 0 };
  }
  bucket[key].count += count;
}

client.once(Events.ClientReady, (c) => {
  console.log(`✅ البوت جاهز ويعمل باسم: ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  const isTargetForum =
    message.channel.id === FORUM_CHANNEL_ID ||
    message.channel.parentId === FORUM_CHANNEL_ID;

  if (!isTargetForum) return;

  const trimmed = message.content.trim();

  // أمر عرض الإحصائيات: !احصائيات
  if (normalizeArabicAndText(trimmed) === '!احصائيات') {
    const stats = loadStats();

    const formatSection = (bucket) => {
      const entries = Object.values(bucket).sort((a, b) => b.count - a.count);
      if (entries.length === 0) return 'لا يوجد بيانات بعد.';
      return entries
        .map((item, i) => `${i + 1}. **${item.name}** : ${item.count}`)
        .join('\n');
    };

    return message.reply(
      `📊 **إحصائيات الفعاليات**\n\n` +
        `👑 **القيادة:**\n${formatSection(stats.leadership)}\n\n` +
        `🎉 **التنظيم:**\n${formatSection(stats.organization)}\n\n` +
        `🪖 **الإشراف:**\n${formatSection(stats.supervision)}`
    );
  }

  // أمر تصفير الإحصائيات: !تصفير
  if (normalizeArabicAndText(trimmed) === '!تصفير') {
    saveStats({ leadership: {}, organization: {}, supervision: {} });
    return message.reply(
      '🗑️ تم تصفير جميع إحصائيات القيادة والتنظيم والإشراف بنجاح.'
    );
  }

  const nContent = normalizeArabicAndText(message.content);
  const looksLikeReport =
    isEventNameLine(message.content) ||
    nContent.includes('عدد مشاركين') ||
    isParticipantsHeader(message.content);

  if (!looksLikeReport) return;

  const parsed = parseReport(message.content);
  const validation = validateReport(parsed);

  if (!validation.isValid) {
    await message.reply(
      `❌ **التقرير غير مكتمل أو مخالف للشروط (لم يتم احتسابه):**\n` +
        validation.errors.map((err) => `• ${err}`).join('\n')
    );
    return;
  }

  const stats = loadStats();

  for (const leader of parsed.leadershipList) {
    addStat(stats.leadership, leader, parsed.eventsCount);
  }

  for (const organizer of parsed.organizersList) {
    addStat(stats.organization, organizer, parsed.eventsCount);
  }

  for (const supervisor of parsed.supervisionList) {
    addStat(stats.supervision, supervisor, parsed.eventsCount);
  }

  saveStats(stats);

  await message.react('✅');
  await message.reply(
    `✅ **تم اعتماد التقرير واحتساب (${parsed.eventsCount}) فعاليات:**\n` +
      `• الفعاليات: ${parsed.eventsList.join(' + ')}\n` +
      `• 👑 القيادة (${parsed.leadershipList.join('، ')}): **+${parsed.eventsCount}**\n` +
      `• 🎉 التنظيم (${parsed.organizersList.join('، ')}): **+${parsed.eventsCount}**` +
      (parsed.supervisionList.length > 0
        ? `\n• 🪖 الإشراف (${parsed.supervisionList.join('، ')}): **+${parsed.eventsCount}**`
        : '')
  );
});

if (!TOKEN || TOKEN === 'ضع_توكن_البوت_هنا') {
  console.error('❌ لم يتم ضبط DISCORD_TOKEN بعد.');
  process.exit(1);
}

if (!FORUM_CHANNEL_ID || FORUM_CHANNEL_ID === 'ضع_ايدي_قناة_الفورم_هنا') {
  console.error('❌ لم يتم ضبط FORUM_CHANNEL_ID بعد.');
  process.exit(1);
}

client.login(TOKEN);
