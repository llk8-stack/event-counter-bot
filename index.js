const { Client, GatewayIntentBits, Events } = require('discord.js');
const fs = require('fs');

// ================== الإعدادات الأساسية ==================
const TOKEN = process.env.DISCORD_TOKEN || 'ضع_توكن_البوت_هنا';
const FORUM_CHANNEL_ID = process.env.FORUM_CHANNEL_ID || '1576403878126026828';
const DATA_FILE = './stats.json';

// أسماء/ألقاب القائد والنائب المسموح لهم في خانة الإشراف (بحروف صغيرة للمقارنة)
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

function cleanText(str) {
  return str
    .replace(/<@!?(\d+)>/g, '$1')
    .replace(/[^\p{L}\p{N}\s+@./-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeKey(name) {
  return cleanText(name).toLowerCase();
}

function splitPeople(rawValue) {
  if (!rawValue) return [];
  return rawValue
    .split(/[,،+|&/ و\n]+/u)
    .map((p) => cleanText(p))
    .filter(
      (p) =>
        p.length > 0 &&
        !['لا يوجد', 'بدون', '-', 'none'].includes(p.toLowerCase())
    );
}

function parseReport(content) {
  const lines = content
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
    const lowerLine = line.toLowerCase();

    if (
      line.includes('اسماء المشاركين') ||
      line.includes('أسماء المشاركين') ||
      lowerLine.includes('اسماء المشاركين')
    ) {
      readingParticipantsSection = true;
      const afterColon = line.split(':').slice(1).join(':').trim();
      if (afterColon) {
        participantsNames.push(...splitPeople(afterColon));
      }
      continue;
    }

    if (readingParticipantsSection) {
      if (
        line.includes('اسم فعالية') ||
        line.includes('تاريخ') ||
        line.includes('عدد مشاركين') ||
        line.includes('قيادة') ||
        line.includes('تنظيم') ||
        line.includes('اشراف') ||
        line.includes('إشراف') ||
        line.startsWith('@')
      ) {
        readingParticipantsSection = false;
      } else {
        const cleaned = cleanText(line);
        if (cleaned) participantsNames.push(cleaned);
        continue;
      }
    }

    if (line.includes('اسم فعالية') || line.includes('اسم الفعالية')) {
      const rawEvents = line.split(':').slice(1).join(':').trim();
      eventsList = rawEvents
        .split('+')
        .map((e) => e.trim())
        .filter((e) => e.length > 0);
    } else if (line.includes('تاريخ')) {
      dateValue = line.split(':').slice(1).join(':').trim() || null;
    } else if (line.includes('عدد مشاركين') || line.includes('عدد المشاركين')) {
      const numMatch = line.match(/\d+/);
      if (numMatch) {
        declaredParticipantsCount = parseInt(numMatch[0], 10);
      }
    } else if (line.includes('قيادة')) {
      const rawLeader = line.split(':').slice(1).join(':').trim();
      leadershipList = splitPeople(rawLeader);
    } else if (line.includes('تنظيم')) {
      const rawOrg = line.split(':').slice(1).join(':').trim();
      organizersList = splitPeople(rawOrg);
    } else if (line.includes('اشراف') || line.includes('إشراف')) {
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
      'لم يتم العثور على أسماء فعاليات صحيحة في خانة `اسم فعالية:` (تأكد من كتابة الأسماء وفصلها بـ `+` إن كانت متعددة).'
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
    const isAllowedSupervisor = LEADERS_AND_DEPUTIES.some((roleName) =>
      normalizeKey(sup).includes(roleName)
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

client.once(Events.ClientReady, (c) => {
  console.log(`✅ البوت جاهز ويعمل باسم: ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  const isTargetForum =
    message.channel.id === FORUM_CHANNEL_ID ||
    message.channel.parentId === FORUM_CHANNEL_ID;

  if (!isTargetForum) return;

  // أمر عرض الإحصائيات: !احصائيات
  if (message.content.trim() === '!احصائيات') {
    const stats = loadStats();

    const formatSection = (obj) => {
      const entries = Object.entries(obj).sort((a, b) => b[1] - a[1]);
      if (entries.length === 0) return 'لا يوجد بيانات بعد.';
      return entries
        .map(([name, count], i) => `${i + 1}. **${name}** : ${count}`)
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
  if (message.content.trim() === '!تصفير') {
    saveStats({ leadership: {}, organization: {}, supervision: {} });
    return message.reply(
      '🗑️ تم تصفير جميع إحصائيات القيادة والتنظيم والإشراف بنجاح.'
    );
  }

  const looksLikeReport =
    message.content.includes('اسم فعالية') ||
    message.content.includes('عدد مشاركين') ||
    message.content.includes('اسماء المشاركين');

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
    stats.leadership[leader] =
      (stats.leadership[leader] || 0) + parsed.eventsCount;
  }

  for (const organizer of parsed.organizersList) {
    stats.organization[organizer] =
      (stats.organization[organizer] || 0) + parsed.eventsCount;
  }

  for (const supervisor of parsed.supervisionList) {
    stats.supervision[supervisor] =
      (stats.supervision[supervisor] || 0) + parsed.eventsCount;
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
