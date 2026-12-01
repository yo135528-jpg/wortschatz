import { z } from 'zod';

/**
 * "Konuşma": speaking practice. Every topic is a task the learner talks through in a fresh
 * claude.ai chat (voice mode), started with a message the app builds. The app keeps the topic
 * list, the schedule (FSRS, see domain/speakingProgress) and the mistakes of the last session.
 */

const text = z.string().min(1);
const kebab = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'id must be kebab-case');
/** German text with its natural Turkish meaning. */
const pair = z.object({ de: text, tr: text });

/** The four kinds of speaking, in display order. */
export const SPEAKING_KINDS = ['rolle', 'meinung', 'vortrag', 'erzaehlen'] as const;
export type SpeakingKind = (typeof SPEAKING_KINDS)[number];

export const SPEAKING_KIND_LABELS: Record<SpeakingKind, string> = {
  rolle: 'Rol oyunu',
  meinung: 'Fikir ve tartışma',
  vortrag: 'Sunum',
  erzaehlen: 'Anlatma',
};

/** One-line Turkish explanation of each kind, shown on the home screen. */
export const SPEAKING_KIND_HINTS: Record<SpeakingKind, string> = {
  rolle: 'Bir durumu canlandırırsın: sen kendi rolündesin, Claude karşı taraf.',
  meinung: 'Bir konuda fikrini söyler, gerekçe gösterir ve karşı görüşe cevap verirsin.',
  vortrag: 'Sınavdaki gibi 2–3 dakikalık bir sunum yapar, sonra soruları cevaplarsın.',
  erzaehlen: 'Yaşadığın bir şeyi geçmiş zamanla anlatırsın, Claude ayrıntı sorar.',
};

export const SpeakingTopicSchema = z.object({
  /** Frozen: the schedule and the saved mistakes are keyed by it. */
  id: kebab,
  kind: z.enum(SPEAKING_KINDS),
  titleTr: text,
  titleDe: text,
  /** The task in exam style (Goethe/telc B2), German + natural Turkish. */
  task: pair,
  /** Role play only: who the learner is ("du") and who Claude plays ("partner"). */
  roles: z.object({ du: pair, partner: pair }).optional(),
  /** Points the conversation should cover. */
  points: z.array(pair).min(4).max(6),
  /** Phrases and collocations the learner should try to use. */
  phrases: z.array(pair).min(6).max(10),
  /** Optional link to an everyday-life lesson id (src/data/alltag). */
  alltag: kebab.optional(),
});

export type SpeakingTopic = z.infer<typeof SpeakingTopicSchema>;
export type SpeakingTopicInput = z.input<typeof SpeakingTopicSchema>;

/**
 * Validates the topic list. `alltagIds` (every lesson id of the curriculum map) is checked when
 * given, so a link never points to a lesson that does not exist.
 */
export function speakingFileSchema(alltagIds?: ReadonlySet<string>) {
  return z.array(SpeakingTopicSchema).superRefine((topics, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
    const seen = new Set<string>();
    topics.forEach((topic, index) => {
      if (seen.has(topic.id)) issue([index, 'id'], `duplicate id "${topic.id}"`);
      seen.add(topic.id);
      if (topic.kind === 'rolle' && !topic.roles) issue([index, 'roles'], 'a role play needs roles (du + partner)');
      if (topic.kind !== 'rolle' && topic.roles) issue([index, 'roles'], 'only role plays have roles');
      if (topic.alltag && alltagIds && !alltagIds.has(topic.alltag)) {
        issue([index, 'alltag'], `unknown everyday-life lesson "${topic.alltag}"`);
      }
      const phrases = topic.phrases.map((phrase) => phrase.de);
      if (new Set(phrases).size !== phrases.length) issue([index, 'phrases'], 'phrases must be unique');
    });
  });
}

/** Parses and validates the speaking topics; throws a readable error on failure. */
export function parseSpeaking(raw: unknown, alltagIds?: ReadonlySet<string>): SpeakingTopic[] {
  const result = speakingFileSchema(alltagIds).safeParse(raw);
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  [${issue.path.join('.')}] ${issue.message}`);
    throw new Error(`speaking topics are invalid:\n${lines.join('\n')}`);
  }
  return result.data;
}

export function countByKind(topics: SpeakingTopic[]): Record<SpeakingKind, number> {
  const counts = { rolle: 0, meinung: 0, vortrag: 0, erzaehlen: 0 };
  for (const topic of topics) counts[topic.kind]++;
  return counts;
}

// ---------- Start message for claude.ai ----------

/** The last mistakes are included, but a very long log is cut so the message stays short. */
export const MAX_LOG_CHARS = 1500;

const ROLE_TR: Record<SpeakingKind, (topic: SpeakingTopic) => string> = {
  rolle: (topic) =>
    `Bu bir rol oyunu. Sen „${topic.roles?.partner.de}“ rolündesin, ben „${topic.roles?.du.de}“ rolündeyim. ` +
    'Rolünde kal, gerçekçi ol ve işimi biraz zorlaştır (soru sor, itiraz et, ayrıntı iste).',
  meinung: () =>
    'Sınavdaki konuşma partnerim ol: fikrimi sor, gerekçe iste, bazen karşı görüşü savun ki tartışma gerçek olsun.',
  vortrag: () =>
    'Sınav görevlisi ol: önce benim 2–3 dakikalık sunumumu dinle ve araya girme. ' +
    'Sunum bitince sunumla ilgili 2–3 soru sor ve kısa bir tartışma yap.',
  erzaehlen: () =>
    'İlgili bir dinleyici ol: anlattıklarıma doğal tepki ver ve ayrıntı sor (ne oldu, ne hissettin, sonra ne yaptın). ' +
    'Geçmiş zamanları (Perfekt, Präteritum) kullanmamı sağlayacak sorular sor.',
};

const START_TR: Record<SpeakingKind, string> = {
  rolle: 'Şimdi başla: rolüne uygun ilk cümleyi sen söyle.',
  meinung: 'Şimdi başla: konuyu bir cümleyle aç ve bana ilk soruyu sor.',
  vortrag: 'Şimdi başla: bana kısaca „Bitte beginnen Sie.“ de ve dinle.',
  erzaehlen: 'Şimdi başla: bana ilk soruyu sor.',
};

/**
 * The message the learner pastes into a NEW claude.ai chat. Instructions are Turkish (the learner
 * reads them too), the topic and the conversation German. Works in voice mode: short turns, and
 * the mistakes come only at the end, in a fixed format the learner pastes back into the app.
 */
export function buildSpeakingPrompt(topic: SpeakingTopic, lastLog: string | null = null): string {
  const lines: string[] = [
    'Merhaba! Almanca konuşma pratiği yapmak istiyorum. Seviyem B2, Goethe/telc B2 sınavına hazırlanıyorum.',
    'Büyük ihtimalle sesli modda konuşacağız.',
    '',
    `Senin rolün: ${ROLE_TR[topic.kind](topic)}`,
    '',
    'Kurallar:',
    '- Sadece Almanca konuş.',
    '- Kısa konuş: her seferinde en fazla 2–3 cümle, sonra sıra bana gelsin. Konuşmayı ben taşıyayım.',
    '- Her seferinde tek soru sor; cevabıma göre takip soruları sor.',
    '- Konuşma sırasında hatalarımı düzeltme. Sadece „Wie sagt man …?“ ya da „Korrigier mich bitte.“ dersem kısaca yardım et.',
    '- Bir şeyi anlamazsan Almanca tekrar sor.',
    '- Yaklaşık 10–15 dakika sonra ya da ben „Ende“ dediğimde konuşmayı bitir ve aşağıdaki formatta bir Fehlerprotokoll ver.',
    '',
    `Thema: ${topic.titleDe}`,
    `Aufgabe: ${topic.task.de}`,
  ];
  if (topic.roles) {
    lines.push(`Meine Rolle: ${topic.roles.du.de}`, `Deine Rolle: ${topic.roles.partner.de}`);
  }
  lines.push('', 'Diese Punkte sollen im Gespräch vorkommen:', ...topic.points.map((point) => `- ${point.de}`));
  lines.push(
    '',
    'Diese Redemittel möchte ich benutzen (sag mir am Ende, welche ich nicht benutzt habe):',
    ...topic.phrases.map((phrase) => `- ${phrase.de}`),
  );
  const log = lastLog?.trim();
  if (log) {
    const cut = log.length > MAX_LOG_CHARS ? `${log.slice(0, MAX_LOG_CHARS)} …` : log;
    lines.push(
      '',
      'Geçen sefer bu konuda yaptığım hatalar. Bunları tekrar yapıp yapmadığıma dikkat et ve protokolde belirt:',
      cut,
    );
  }
  lines.push(
    '',
    'Fehlerprotokoll formatı (konuşma bitince, düz metin olarak, kopyalayabileceğim şekilde; en önemli en fazla 8 hata):',
    `FEHLERPROTOKOLL – ${topic.titleDe}`,
    '1. Mein Satz: … → Korrigiert: … → (kısa Türkçe açıklama: neden)',
    '2. …',
    'Besser so sagen:',
    '- (benim söylediğimden daha doğal 3 ifade, her birinin Türkçesiyle)',
    'Nicht benutzt: (listeden hiç kullanmadığım Redemittel)',
    'Gesamt: (tek satır genel değerlendirme, Türkçe)',
    '',
    START_TR[topic.kind],
  );
  return lines.join('\n');
}
