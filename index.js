const { Client, GatewayIntentBits, Events } = require('discord.js');
const fs = require('fs');
const http = require('http');

const TOKEN = process.env.DISCORD_TOKEN || 'ضع_توكن_البوت_هنا';
const FORUM_CHANNEL_ID = process.env.FORUM_CHANNEL_ID || '1576403878126026828';
const DATA_FILE = './stats.json';
const PORT = process.env.PORT || 3000;

const KURDO_NAMES = ['kurdo ali', 'kurdo', 'كوردو علي', 'كوردو'];
const ABOOD_NAMES = ['dr abood', 'abood', 'عبوود', 'عبود', 'دكتور عبود'];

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

function loadStats() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      const initial = { leadership: {}, organization: {}, supervision: {} };
      fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2));
      return initial;
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw || '{}');
    return {
      leadership: parsed.leadership || {},
      organization: parsed.organization || {},
      supervision: parsed.supervision || {},
    };
  } catch (e) {
    return { leadership: {}, organization: {}, supervision: {} };
  }
}

function saveStats(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function normalizeText(str) {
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

function cleanName(str) {
  return String(str || '')
    .replace(/<@!?(\d+)>/g, '$1')
    .replace(/^\s*\d+\s*[-–—.)•*]*\s*/u, '')
    .replace(/[^\p{L}\p{N}\s+@./&-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractEventsList(rawEventsText) {
  const cleanedRaw = String(rawEventsText || '').trim();
  if (!cleanedRaw) return [];

  return cleanedRaw
    .split(/\s*(?:\+|[-–—]+|[،,;؛'’]+|\s+و\s+)\s*/u)
    .map((part) => cleanName(part))
    .filter((part) => part.length > 0);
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

function splitPeople(rawValue) {
  if (!rawValue) return [];
  return String(rawValue)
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
}

function isEventNameLine(line) {
  const n = normalizeText(line);
  return n.includes('اسم فعاليه') || n.startsWith('فعاليه');
}

function isParticipantsHeader(line) {
  const n = normalizeText(line);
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
    const nLine = normalizeText(line);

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
        const cleaned = cleanName(line);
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
    if (!kurdoIsLeader) supervisionList.push(kurdoInParticipants);
    if (!aboodIsLeader) extraOrganizersFromAbood.push(aboodInParticipants);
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
    return ALLOWED_ORGANIZERS.some((allowed) => isSamePerson(org, allowed));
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
    const isKurdo = matchesAnyName(sup, KURDO_NAMES);
    const isAbood = matchesAnyName(sup, ABOOD_NAMES);
    if (!isKurdo && !isAbood) {
      errors.push(`خانة اشراف مخصصة لكوردو أو عبوود فقط، ولا يُسمح بوضع (${sup}).`);
      continue;
    }
    if (!isInList(sup, parsed.participantsNames)) {
      errors.push(`المشرف (${sup}) يجب أن يكون مكتوباً ضمن اسماء المشاركين.`);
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

function addStat(bucket, displayName, count) {
  const existingKey = Object.keys(bucket).find((k) =>
    isSamePerson(bucket[k].name || k, displayName)
  );
  if (existingKey) {
    bucket[existingKey].count += count;
    return;
  }
  const key = normalizeText(displayName);
  bucket[key] = { name: displayName, count };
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

  const sumForPerson = (bucket, personName) => {
    let total = 0;
    for (const item of Object.values(bucket)) {
      if (isSamePerson(item.name || '', personName)) {
        total += Number(item.count || 0);
      }
    }
    return total;
  };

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
    `\n\nإجمالي فعاليات القيادة: ${totalLeadershipEvents}`
  );
}

async function safeReply(message, text) {
  try {
    await message.reply(text);
  } catch (err) {
    await message.channel.send(text);
  }
}

client.once(Events.ClientReady, (c) => {
  console.log('Bot online:', c.user.tag);
});

client.on(Events.MessageCreate, async (message) => {
  try {
    if (message.author.bot) return;

    const cmd = normalizeText(message.content);

    if (cmd.includes('احصائيات') || cmd.includes('احصاءات')) {
      const stats = loadStats();
      const msgText = buildSimpleStatsMessage(stats);
      await safeReply(message, msgText);
      return;
    }

    if (cmd === '!تصفير' || cmd === 'تصفير') {
      saveStats({ leadership: {}, organization: {}, supervision: {} });
      await safeReply(message, 'تم تصفير جميع الإحصائيات بنجاح.');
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

    await safeReply(message, replyText);
  } catch (err) {
    console.error('Message handler error:', err);
  }
});

if (!TOKEN || TOKEN === 'ضع_توكن_البوت_هنا') {
  console.error('DISCORD_TOKEN missing.');
  process.exit(1);
}

client.login(TOKEN);
