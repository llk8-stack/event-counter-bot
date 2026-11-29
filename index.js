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
  'dr abdullah',
  'kenano kenan',
  'dana bandar',
  'jahan fawzi',
  'mr yeslm',
];

// الهيكل الإداري للنموذج الثابت
const ADMIN_HEADS = [
  { key: 'kurdo', label: 'Kurdo ali', role: 'admin', evaluation: null },
];

const EVENT_MANAGEMENT = [
  { key: 'abood', label: 'Dr Abood', role: 'management', evaluation: 'لا يوجد تقييم بعذر' },
];

const TEAM_MEMBERS = [
  { key: 'abdullah', label: 'Dr ABDULLAH', evaluation: 'لا يوجد تقييم بعذر' },
  { key: 'ali_aim', label: 'Ali Aim', evaluation: 'ممتاز' },
  { key: 'kenano', label: 'Kenano kenan', evaluation: 'لايوجد تقيم بعذر' },
  { key: 'queen_haifa', label: 'Queen Haifa', evaluation: 'ممتاز' },
  { key: 'dana', label: 'Dana Bandar', evaluation: 'لايوجد تقيم بعذر' },
  { key: 'hossein', label: 'Sir Hossein', evaluation: 'ضعيف' },
  { key: 'jahan', label: 'Jahan Fawzi', evaluation: 'لا يوجد تقييم انفصل' },
  { key: 'yeslm', label: 'Mr Yeslm', evaluation: 'جيد كمتدرب' },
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

// استخراج الفعاليات وحساب عددها بدقة سواء فُصلت بـ (+) أو (-) أو (و) أو فواصل
function extractEventsList(rawEventsText) {
  const cleanedRaw = String(rawEventsText || '').trim();
  if (!cleanedRaw) return [];

  return cleanedRaw
    .split(/\s*(?:\+|[-–—]+|[،,;؛'’]+|\s+و\s+)\s*/u)
    .map((part) => cleanDisplayName(part))
    .filter((part) => part.length > 0);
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
      const rawOrg = line.split(':').slice(1).join(':').trim();
      rawOrganizersList = splitPeople(rawOrg);
    } else if (nLine.includes('اشراف')) {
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

function getStatCount(bucket, personLabel) {
  let aliases = [personLabel];
  if (matchesAnyName(personLabel, KURDO_NAMES)) aliases = KURDO_NAMES;
  if (matchesAnyName(personLabel, ABOOD_NAMES)) aliases = ABOOD_NAMES;

  let total = 0;
  for (const item of Object.values(bucket)) {
    const itemName = item.name || '';
    if (
      aliases.some((alias) => isSamePersonExactOrTokens(itemName, alias)) ||
      isSamePersonExactOrTokens(itemName, personLabel)
    ) {
      total += Number(item.count || 0);
    }
  }
  return total;
}

function buildAdminReportText(stats) {
  const kurdoLead = getStatCount(stats.leadership, 'Kurdo ali');
  const kurdoSup = getStatCount(stats.supervision, 'Kurdo ali');

  const aboodLead = getStatCount(stats.leadership, 'Dr Abood');
  const aboodSup = getStatCount(stats.supervision, 'Dr Abood');

  const totalWeekEvents = Object.values(stats.leadership).reduce(
    (sum, item) => sum + Number(item.count || 0),
    0
  );

  const membersBlock = TEAM_MEMBERS.map((m) => {
    const lead = getStatCount(stats.leadership, m.label);
    const org = getStatCount(stats.organization, m.label);
    return (
      `${m.label}\n` +
      `👑 القياده: ${lead}\n` +
      `🎉 تنظيم: ${org}\n` +
      `⭐ التقييم: ${m.evaluation}`
    );
  }).join('\n\n');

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
    `⭐ التقييم: لا يوجد تقييم بعذر\n\n` +
    `--------------------------------\n\n` +
    `الاعضاء:\n` +
    `------------------------\n\n` +
    `${membersBlock}\n\n` +
    `عدد فعاليات هاد الاسبوع:${totalWeekEvents}\n\n` +
    `🌟 ختام التقرير\n\n` +
    `ونسعى خلال الفترة المقبلة إلى تطوير الأداء، ورفع مستوى الإنجاز، وتعزيز روح التعاون والعمل الجماعي، بما يحقق المزيد من النجاحات والإنجازات لفريق الفعاليات الطبية.\n\n` +
    `معًا نحو مزيدٍ من التميز والنجاح.`
  );
}

async function sendLongReply(message, fullText) {
  const maxLen = 1900;
  if (fullText.length <= maxLen) {
    await message.reply(fullText);
    return;
  }

  const chunks = [];
  let current = '';
  for (const line of fullText.split('\n')) {
    if ((current + '\n' + line).length > maxLen) {
      if (current) chunks.push(current);
      current = line;
    } else {
      current = current ? `${current}\n${line}` : line;
    }
  }
  if (current) chunks.push(current);

  for (let i = 0; i < chunks.length; i++) {
    if (i === 0) {
      await message.reply(chunks[i]);
    } else {
      await message.channel.send(chunks[i]);
    }
  }
}

client.once(Events.ClientReady, (c) => {
  console.log(`✅ البوت جاهز ويعمل باسم: ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  try {
    if (message.author.bot) return;

    const trimmed = message.content.trim();
    const normalizedCmd = normalizeArabicAndText(trimmed);

    // أمر عرض الإحصائيات: !احصائيات / !إحصائيات / احصائيات
    if (
  normalizedCmd.includes('احصائيات') ||
  normalizedCmd.includes('احصاءات')
) {
  const stats = loadStats();
  const reportText = buildAdminReportText(stats);
  await sendLongReply(message, reportText);
  return;
}

      const stats = loadStats();
      const reportText = buildAdminReportText(stats);
      await sendLongReply(message, reportText);
      return;
    }

    // أمر تصفير الإحصائيات: !تصفير / تصفير
    if (normalizedCmd === '!تصفير' || normalizedCmd === 'تصفير') {
      saveStats({ leadership: {}, organization: {}, supervision: {} });
      await message.reply(
        '🗑️ تم تصفير جميع إحصائيات القيادة والتنظيم والإشراف بنجاح.'
      );
      return;
    }

    const isTargetForum =
      !FORUM_CHANNEL_ID ||
      message.channel.id === FORUM_CHANNEL_ID ||
      message.channel.parentId === FORUM_CHANNEL_ID ||
      (message.channel.parent && message.channel.parent.id === FORUM_CHANNEL_ID);

    if (!isTargetForum) return;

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

    await message.react('✅').catch(() => {});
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
  } catch (err) {
    console.error('❌ خطأ أثناء معالجة الرسالة:', err);
  }
});

if (!TOKEN || TOKEN === 'ضع_توكن_البوت_هنا') {
  console.error('❌ لم يتم ضبط DISCORD_TOKEN بعد.');
  process.exit(1);
}

client.login(TOKEN);
