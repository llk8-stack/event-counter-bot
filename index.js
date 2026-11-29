const { Client, GatewayIntentBits, Events } = require('discord.js');
const fs = require('fs');
const http = require('http');

// ================== الإعدادات الأساسية ==================
const TOKEN = process.env.DISCORD_TOKEN || 'ضع_توكن_البوت_هنا';
const FORUM_CHANNEL_ID = process.env.FORUM_CHANNEL_ID || '1576403878126026828';
const DATA_FILE = './stats.json';
const PORT = process.env.PORT || 3000;

// أسماء كوردو وأنت (عبوود) — المشرفون فقط
const KURDO_NAMES = ['kurdo ali', 'kurdo', 'كوردو علي', 'كوردو'];
const ABOOD_NAMES = ['dr abood', 'abood', 'عبوود', 'عبود', 'دكتور عبود'];

// الأسماء المعتمدة للتنظيم فقط (عدّل أو أضف حسب حاجتك)
const ALLOWED_ORGANIZERS = [
  'sir hossein',
  'ali aim',
  'queen haifa',
  'wolf ekab',
];

// قائمة الألعاب المعتمدة في الفعاليات
const KNOWN_EVENTS = [
  { label: 'الصياد', aliases: ['الصياد', 'صياد'] },
  { label: 'جرب حظك', aliases: ['جرب حظك', 'حظك'] },
  { label: 'الأرقام', aliases: ['الارقام', 'ارقام'] },
  { label: 'الحظ', aliases: ['الحظ', 'حظ'] },
  { label: 'الكرسي', aliases: ['الكرسي', 'كرسي'] },
  { label: 'شد الحبل', aliases: ['شد الحبل', 'شد حبل'] },
  { label: 'الطلقة المحظورة', aliases: ['الطلقه المحظوره', 'طلقه محظوره', 'الطلقة المحظورة'] },
  { label: 'دعس اللاعبين', aliases: ['دعس اللاعبين', 'دعس'] },
  { label: 'نظرة أولى', aliases: ['نظره اولي', 'نظره اولى', 'نظرة اولى', 'نظرة أولى'] },
  { label: 'تيزر 1v1', aliases: ['تيزر 1v1', 'تيزر1v1', 'تيزر 1&1', 'تيزر1&1', 'تيزر 1 و 1', '1v1'] },
  { label: 'تيزر جماعي', aliases: ['تيزر جماعي', 'جماعي'] },
  { label: 'سؤال وجواب', aliases: ['سؤال وجواب', 'سؤال و جواب', 'اسئله واجوبه', 'اسئلة واجوبة', 'اسئله و اجوبه', 'اسئلة و أجوبة'] },
  { label: 'دق الباب', aliases: ['دق الباب', 'دق باب'] },
  { label: 'حجرة ورقة', aliases: ['حجره ورقه', 'حجره ورقه مقص', 'حجرة ورقة مقص', 'حجر ورق مقص'] },
  { label: 'الجاسوس', aliases: ['الجاسوس', 'جاسوس'] },
  { label: 'التوازن', aliases: ['التوازن', 'توازن'] },
  { label: 'ردة الفعل السريع', aliases: ['رده الفعل السريع', 'رده الفعل السريعه', 'ردة الفعل السريعة', 'ردة فعل'] },
  { label: 'غرفة التعذيب', aliases: ['غرفه التعذيب', 'غرفة التعذيب', 'تعذيب'] },
  { label: 'ممر الموت', aliases: ['ممر الموت', 'ممر موت'] },
  { label: 'الرهينة', aliases: ['الرهينه', 'الرهينة', 'رهينه', 'رهينة'] },
  { label: 'بدل مكانك', aliases: ['بدل مكانك', 'بدل مكان'] },
  { label: 'أسئلة عامة', aliases: ['اسئله عامه', 'أسئلة عامة', 'اسئله عامه'] },
  { label: 'تصادم سيارات', aliases: ['تصادم سيارات', 'تصادم'] },
  { label: 'تيزر 3v3', aliases: ['تيزر 3v3', 'تيزر3v3', 'تيزر 3 و 3', '3v3'] },
  { label: 'تيزر 2v2', aliases: ['تيزر 2v2', 'تيزر2v2', 'تيزر 2 و 2', '2v2'] },
  { label: 'تدريب', aliases: ['تدريب', 'التدريب'] },
];
// ========================================================

// خادم HTTP بسيط ليتوافق مع Web Service في Render
http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bot is running');
  })
  .listen(PORT, () => {
    console.log(`🌐 HTTP server listening on port ${PORT}`);
  });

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

function normalizeArabicAndText(str) {
  return String(str || '')
    .replace(/<@!?(\d+)>/g, '$1')
    .replace(/^\s*\d+\s*[-–—.)•*]*\s*/u, '')
    .toLowerCase()
    .replace(/[أإآا]/g, 'ا')
    .replace(/[ةه]/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s+@./&-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanDisplayName(str) {
  return String(str || '')
    .replace(/<@!?(\d+)>/g, '$1')
    .replace(/^\s*\d+\s*[-–—.)•*]*\s*/u, '')
    .replace(/[^\p{L}\p{N}\s+@./&-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeKey(name) {
  return normalizeArabicAndText(name);
}

// استخراج الفعاليات بمرونة سواء فُصلت بـ (+) أو (-) أو (و) أو فواصل أو بأسماء الألعاب المعتمدة
function extractEventsList(rawEventsText) {
  const cleanedRaw = String(rawEventsText || '').trim();
  if (!cleanedRaw) return [];

  // 1. محاولة مطابقة الألعاب المعتمدة بالترتيب داخل النص
  const normalizedFull = normalizeArabicAndText(
    cleanedRaw
      .replace(/\s+و\s+/g, ' + ')
      .replace(/[،,;'’]+/g, ' + ')
      .replace(/\s+[-–—]+\s+/g, ' + ')
      .replace(/(^|\s)[-–—]+(?=\s|$)/g, ' + ')
  );

  const foundKnown = [];
  for (const ev of KNOWN_EVENTS) {
    const matched = ev.aliases.some((alias) => {
      const nAlias = normalizeArabicAndText(alias);
      if (!nAlias) return false;
      const escaped = nAlias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(^|\\s)${escaped}(\\s|$)`, 'i');
      return regex.test(normalizedFull);
    });
    if (matched && !foundKnown.includes(ev.label)) {
      foundKnown.push(ev.label);
    }
  }

  // إذا تم التعرف على فعاليتين أو أكثر من القائمة المعتمدة نستخدمها مباشرة
  if (foundKnown.length >= 2) {
    return foundKnown;
  }

  // 2. تقسيم يدوي مرن حسب الفواصل الشائعة (+ ، ، ، ' و - المفصولة بمسافات)
  const splitParts = cleanedRaw
    .split(/\s*\+\s*|\s*[،,;؛'’]+\s*|\s+و\s+|\s+[-–—]+\s+/u)
    .map((part) => cleanDisplayName(part))
    .filter((part) => part.length > 0);

  if (splitParts.length > 1) {
    return splitParts;
  }

  // 3. في حال كانت فعالية واحدة فقط
  if (foundKnown.length === 1) {
    return [foundKnown[0]];
  }

  const singleCleaned = cleanDisplayName(cleanedRaw);
  return singleCleaned ? [singleCleaned] : [];
}

function isSamePersonExactOrTokens(a, b) {
  const ka = normalizeKey(a);
  const kb = normalizeKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;

  const tokensA = ka.split(' ').filter(Boolean);
  const tokensB = kb.split(' ').filter(Boolean);

  if (tokensA.length === tokensB.length) {
    return tokensA.every((t, idx) => t === tokensB[idx]);
  }

  if (tokensA.length === 1) {
    return tokensB.includes(tokensA[0]);
  }
  if (tokensB.length === 1) {
    return tokensA.includes(tokensB[0]);
  }

  return false;
}

function isInList(person, list) {
  return list.some((item) => isSamePersonExactOrTokens(person, item));
}

function matchesAnyName(person, nameList) {
  return nameList.some((n) => isSamePersonExactOrTokens(person, n));
}

function splitPeople(rawValue) {
  if (!rawValue) return [];
  return String(rawValue)
    .split(/[,،+|&/\n]+/u)
    .map((p) => cleanDisplayName(p))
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
        ].includes(normalizeKey(p))
    );
}

function isEventNameLine(line) {
  const n = normalizeArabicAndText(line);
  return n.includes('اسم فعاليه') || n.startsWith('فعاليه');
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
  let rawOrganizersList = [];
  let rawSupervisionList = [];
  let participantsNames = [];
  let hasOrganizationLine = false;
  let hasSupervisionLine = false;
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

      eventsList = extractEventsList(rawEvents);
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
      hasOrganizationLine = true;
      const rawOrg = line.split(':').slice(1).join(':').trim();
      rawOrganizersList = splitPeople(rawOrg);
    } else if (nLine.includes('اشراف')) {
      hasSupervisionLine = true;
      const rawSup = line.split(':').slice(1).join(':').trim();
      rawSupervisionList = splitPeople(rawSup);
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

  if (kurdoInParticipants && aboodInParticipants) {
    if (!kurdoIsLeader) {
      supervisionList.push(kurdoInParticipants);
    }
    if (!aboodIsLeader) {
      extraOrganizersFromAbood.push(aboodInParticipants);
    }
  } else {
    if (kurdoInParticipants && !kurdoIsLeader) {
      supervisionList.push(kurdoInParticipants);
    }
    if (aboodInParticipants && !aboodIsLeader) {
      supervisionList.push(aboodInParticipants);
    }
  }

  const baseOrganizers = rawOrganizersList.filter((org) => {
    if (isInList(org, leadershipList)) return false;
    if (isInList(org, supervisionList)) return false;
    return ALLOWED_ORGANIZERS.some((allowed) =>
      isSamePersonExactOrTokens(org, allowed)
    );
  });

  const organizersList = [...baseOrganizers];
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
    hasOrganizationLine,
    hasSupervisionLine,
    kurdoInParticipants,
    aboodInParticipants,
    kurdoIsLeader,
    aboodIsLeader,
  };
}

function validateReport(parsed) {
  const errors = [];

  if (parsed.eventsCount === 0) {
    errors.push(
      'لم يتم العثور على أسماء فعاليات صحيحة في خانة `اسم فعالية:`.'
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

  if (parsed.kurdoInParticipants && !parsed.kurdoIsLeader) {
    const kurdoListedInSup = isInList(
      parsed.kurdoInParticipants,
      parsed.rawSupervisionList
    );
    if (!kurdoListedInSup) {
      errors.push(
        `كوردو (${parsed.kurdoInParticipants}) موجود بالمشاركة وغير مكتوب في خانة \`اشراف\`.`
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
        `عبوود (${parsed.aboodInParticipants}) موجود بالمشاركة وغير مكتوب في خانة \`اشراف\`.`
      );
    }
  }

  for (const sup of parsed.rawSupervisionList) {
    const isKurdo = matchesAnyName(sup, KURDO_NAMES);
    const isAbood = matchesAnyName(sup, ABOOD_NAMES);
    if (!isKurdo && !isAbood) {
      errors.push(
        `خانة \`اشراف\` مخصصة لكوردو أو عبوود فقط، ولا يُسمح بوضع (${sup}) في الإشراف.`
      );
      continue;
    }
    if (!isInList(sup, parsed.participantsNames)) {
      errors.push(
        `المشرف (${sup}) يجب أن يكون مكتوباً أيضاً ضمن \`اسماء المشاركين\`.`
      );
    }
  }

  for (const participant of parsed.participantsNames) {
    if (isInList(participant, parsed.leadershipList)) continue;
    if (isInList(participant, parsed.supervisionList)) continue;

    const isAllowedOrg = ALLOWED_ORGANIZERS.some((allowedOrg) =>
      isSamePersonExactOrTokens(participant, allowedOrg)
    );

    if (isAllowedOrg && !isInList(participant, parsed.organizersList)) {
      errors.push(
        `الاسم (${participant}) من المنظمين المعتمدين وموجود في المشاركين، فيجب إضافته في خانة \`تنظيم\`.`
      );
    }
  }

  for (const org of parsed.organizersList) {
    if (!isInList(org, parsed.participantsNames)) {
      errors.push(
        `المنظم (${org}) يجب أن يكون مكتوباً أيضاً ضمن \`اسماء المشاركين\`.`
      );
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

function addStat(bucket, displayName, count) {
  const existingKey = Object.keys(bucket).find((k) =>
    isSamePersonExactOrTokens(bucket[k].name || k, displayName)
  );
  if (existingKey) {
    bucket[existingKey].count += count;
    return;
  }
  const key = normalizeKey(displayName);
  bucket[key] = { name: displayName, count };
}

client.once(Events.ClientReady, (c) => {
  console.log(`✅ البوت جاهز ويعمل باسم: ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  const isTargetForum =
    !FORUM_CHANNEL_ID ||
    message.channel.id === FORUM_CHANNEL_ID ||
    message.channel.parentId === FORUM_CHANNEL_ID ||
    (message.channel.parent && message.channel.parent.id === FORUM_CHANNEL_ID);

  if (!isTargetForum) return;

  const trimmed = message.content.trim();
  const normalizedCmd = normalizeArabicAndText(trimmed);

  if (
    normalizedCmd === '!احصائيات' ||
    normalizedCmd === '!احصاءات' ||
    normalizedCmd === 'احصائيات' ||
    normalizedCmd === 'احصاءات'
  ) {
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

  if (normalizedCmd === '!تصفير' || normalizedCmd === 'تصفير') {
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
      `• 👑 القيادة (${parsed.leadershipList.join('، ')}): **+${parsed.eventsCount}**` +
      (parsed.organizersList.length > 0
        ? `\n• 🎉 التنظيم (${parsed.organizersList.join('، ')}): **+${parsed.eventsCount}**`
        : '') +
      (parsed.supervisionList.length > 0
        ? `\n• 🪖 الإشراف (${parsed.supervisionList.join('، ')}): **+${parsed.eventsCount}**`
        : '')
  );
});

if (!TOKEN || TOKEN === 'ضع_توكن_البوت_هنا') {
  console.error('❌ لم يتم ضبط DISCORD_TOKEN بعد.');
  process.exit(1);
}

client.login(TOKEN);
