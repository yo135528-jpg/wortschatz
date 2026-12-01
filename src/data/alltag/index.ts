import type { AlltagAreaInput, AlltagLessonInput } from '../../domain/alltag';
import { EV } from './ev';
import { ULASIM } from './ulasim';

const l = (id: string, icon: string, titleTr: string, titleDe: string) => ({ id, icon, titleTr, titleDe });

/**
 * The whole everyday-life curriculum ("Gündelik hayat"), A1–B1 with B2 phrases where they sound
 * more natural. Based on the everyday domains of Profile Deutsch and the Goethe exam topics.
 * Every lesson is listed here; the ones without content in ALLTAG_LESSONS show as "yakında".
 */
export const ALLTAG_AREAS: AlltagAreaInput[] = [
  {
    id: 'ev',
    icon: '🏠',
    titleTr: 'Ev ve ev işleri',
    titleDe: 'Wohnen und Haushalt',
    lessons: [
      l('evi-anlatmak', '🛋️', 'Evi anlatmak', 'Die Wohnung beschreiben'),
      l('mutfak', '🍳', 'Mutfak ve yemek yapmak', 'Küche und Kochen'),
      l('banyo', '🛁', 'Banyo ve kişisel bakım', 'Bad und Körperpflege'),
      l('temizlik', '🧹', 'Temizlik ve toplama', 'Putzen und Aufräumen'),
      l('camasir', '🧺', 'Çamaşır', 'Wäsche waschen'),
      l('cop', '♻️', 'Çöp ve geri dönüşüm', 'Müll und Mülltrennung'),
      l('isinma-havalandirma', '🌡️', 'Isınma, havalandırma, elektrik', 'Heizen, Lüften, Strom'),
      l('ariza-tamir', '🔧', 'Arızalar ve tamir', 'Defekte und Reparaturen'),
      l('komsular', '🚪', 'Komşular ve apartman kuralları', 'Nachbarn und Hausordnung'),
      l('tasinma-kira', '📦', 'Taşınma ve kira', 'Umzug und Miete'),
    ],
  },
  {
    id: 'saglik',
    icon: '🩺',
    titleTr: 'Vücut ve sağlık',
    titleDe: 'Körper und Gesundheit',
    lessons: [
      l('vucut-sikayetler', '🤒', 'Vücut ve şikâyetler', 'Körper und Beschwerden'),
      l('doktorda', '👩‍⚕️', 'Doktorda', 'Beim Arzt'),
      l('eczane', '💊', 'Eczane ve ilaç', 'Apotheke und Medikamente'),
      l('hastanede', '🏥', 'Hastanede', 'Im Krankenhaus'),
      l('acil-kaza', '🚑', 'Acil durum ve kaza', 'Notfall und Unfall'),
      l('dis-hekimi', '🦷', 'Diş hekimi', 'Beim Zahnarzt'),
      l('uyku-saglik', '😴', 'Uyku ve sağlıklı yaşam', 'Schlaf und gesund leben'),
    ],
  },
  {
    id: 'yeme-icme',
    icon: '🍽️',
    titleTr: 'Yeme içme',
    titleDe: 'Essen und Trinken',
    lessons: [
      l('supermarket', '🛒', 'Süpermarket', 'Im Supermarkt'),
      l('firin-pazar', '🥖', 'Fırın, kasap, pazar', 'Bäcker, Metzger, Markt'),
      l('restoran', '🍝', 'Restoran ve kafede sipariş', 'Im Restaurant und Café'),
      l('sofra', '🍴', 'Sofrada', 'Am Tisch'),
      l('tarif-pisirme', '🥘', 'Tarif ve pişirme fiilleri', 'Rezepte und Zubereitung'),
      l('tat', '😋', 'Tat ve yemek hakkında konuşmak', 'Über Essen sprechen'),
    ],
  },
  {
    id: 'ulasim',
    icon: '🚦',
    titleTr: 'Sokak ve ulaşım',
    titleDe: 'Straße und Verkehr',
    lessons: [
      l('yaya', '🚶', 'Yaya olarak', 'Zu Fuß unterwegs'),
      l('otobus-tren', '🚌', 'Otobüs ve tren', 'Mit Bus und Bahn'),
      l('bilet-gecikme', '🎫', 'Bilet, aktarma, gecikme', 'Fahrkarten, Umsteigen, Verspätung'),
      l('araba', '🚗', 'Araba, benzin, park', 'Auto, Tanken, Parken'),
      l('bisiklet', '🚲', 'Bisiklet', 'Mit dem Fahrrad'),
      l('yol-tarifi', '🧭', 'Yol tarifi', 'Nach dem Weg fragen'),
      l('taksi-havalimani', '✈️', 'Taksi ve havalimanı', 'Taxi und Flughafen'),
    ],
  },
  {
    id: 'alisveris',
    icon: '🛍️',
    titleTr: 'Alışveriş ve hizmetler',
    titleDe: 'Einkaufen und Dienstleistungen',
    lessons: [
      l('kiyafet', '👕', 'Kıyafet alıp denemek', 'Kleidung kaufen und anprobieren'),
      l('iade', '🔄', 'İade ve değişim', 'Umtauschen und Reklamieren'),
      l('odeme', '💳', 'Ödeme ve kasa', 'Bezahlen an der Kasse'),
      l('kuafor', '💇', 'Kuaför', 'Beim Friseur'),
      l('temizleme-tamirci', '🧵', 'Kuru temizleme ve tamirci', 'Reinigung und Schuster'),
      l('posta-kargo', '📮', 'Postane ve kargo', 'Post und Pakete'),
      l('internet-siparis', '🖱️', 'İnternetten sipariş', 'Online bestellen'),
    ],
  },
  {
    id: 'aile',
    icon: '👨‍👩‍👧',
    titleTr: 'Aile ve çocuklar',
    titleDe: 'Familie und Kinder',
    lessons: [
      l('cocuklarla-gun', '🧸', 'Çocuklarla gün', 'Der Tag mit Kindern'),
      l('uyarmak-ovmek', '☝️', 'Uyarmak, övmek, yasaklamak', 'Ermahnen, loben, verbieten'),
      l('kres-okul', '🎒', 'Kreş ve okul', 'Kita und Schule'),
      l('kutlamalar', '🎂', 'Doğum günü ve kutlamalar', 'Geburtstag und Feste'),
      l('akrabalar', '👪', 'Akrabalar', 'Die Verwandtschaft'),
      l('evcil-hayvan', '🐶', 'Evcil hayvanlar', 'Haustiere'),
    ],
  },
  {
    id: 'zaman',
    icon: '⏰',
    titleTr: 'Gün ve zaman',
    titleDe: 'Tagesablauf und Zeit',
    lessons: [
      l('rutin', '🌅', 'Sabah ve akşam rutini', 'Morgen- und Abendroutine'),
      l('tarih-gunler', '📆', 'Tarihler ve günler', 'Datum und Wochentage'),
      l('saat-randevu', '🗓️', 'Saat ve randevu', 'Uhrzeit und Termine'),
      l('bulusma', '🤝', 'Buluşma ayarlamak', 'Sich verabreden'),
      l('iptal-erteleme', '↩️', 'İptal etmek, ertelemek', 'Absagen und verschieben'),
    ],
  },
  {
    id: 'iletisim',
    icon: '💬',
    titleTr: 'İletişim',
    titleDe: 'Kommunikation',
    lessons: [
      l('selamlasma', '👋', 'Selamlaşma ve sohbet', 'Begrüßen und Smalltalk'),
      l('ozur-tesekkur', '🙏', 'Özür ve teşekkür', 'Sich entschuldigen und bedanken'),
      l('yardim-istemek', '🙋', 'Yardım istemek', 'Um Hilfe bitten'),
      l('davet', '✉️', 'Davet etmek', 'Einladen'),
      l('telefon-mesaj', '📱', 'Telefon ve mesaj', 'Telefon und Nachrichten'),
      l('yanlis-anlama', '❓', 'Yanlış anlaşılmayı düzeltmek', 'Missverständnisse klären'),
    ],
  },
  {
    id: 'resmi',
    icon: '🏛️',
    titleTr: 'Resmî işler',
    titleDe: 'Behörden und Bank',
    lessons: [
      l('belediye', '🏢', 'Adres kaydı ve belediye', 'Anmeldung und Bürgeramt'),
      l('yabancilar-dairesi', '🛂', 'Yabancılar dairesi ve oturum', 'Ausländerbehörde und Aufenthalt'),
      l('form', '📝', 'Form doldurmak', 'Formulare ausfüllen'),
      l('banka', '🏦', 'Banka, hesap, kart', 'Bank, Konto, Karte'),
      l('sigorta', '📄', 'Sigorta', 'Versicherungen'),
      l('polis', '👮', 'Polis ve şikâyet', 'Polizei und Anzeige'),
    ],
  },
  {
    id: 'is',
    icon: '💼',
    titleTr: 'İş',
    titleDe: 'Arbeit',
    lessons: [
      l('is-gunu', '🖥️', 'İş günü', 'Der Arbeitstag'),
      l('is-arkadaslari', '👥', 'İş arkadaşları', 'Mit Kollegen'),
      l('hastalik-izin', '🤧', 'Hastalık bildirimi ve izin', 'Krankmeldung und Urlaub'),
      l('basvuru-mulakat', '📑', 'Başvuru ve mülakat', 'Bewerbung und Vorstellungsgespräch'),
      l('toplanti', '📊', 'Toplantı', 'Besprechungen'),
      l('maas-sozlesme', '📃', 'Maaş, sözleşme, işten ayrılmak', 'Gehalt, Vertrag, Kündigung'),
    ],
  },
  {
    id: 'bos-zaman',
    icon: '🎉',
    titleTr: 'Boş zaman',
    titleDe: 'Freizeit',
    lessons: [
      l('spor', '⚽', 'Spor', 'Sport'),
      l('disari-cikmak', '🍻', 'Dışarı çıkmak', 'Ausgehen'),
      l('sinema-konser', '🎬', 'Sinema ve konser', 'Kino und Konzert'),
      l('seyahat-otel', '🏨', 'Seyahat ve otel', 'Reisen und Hotel'),
      l('doga-gezi', '🥾', 'Doğa ve gezi', 'Natur und Ausflüge'),
    ],
  },
  {
    id: 'hava',
    icon: '🌦️',
    titleTr: 'Hava ve mevsimler',
    titleDe: 'Wetter und Jahreszeiten',
    lessons: [
      l('hava-durumu', '☀️', 'Hava durumu', 'Das Wetter'),
      l('mevsimler-giyim', '🍂', 'Mevsimler ve giyinmek', 'Jahreszeiten und Kleidung'),
    ],
  },
  {
    id: 'teknoloji',
    icon: '📲',
    titleTr: 'Teknoloji',
    titleDe: 'Technik und Medien',
    lessons: [
      l('telefon-internet', '📶', 'Telefon ve internet', 'Handy und Internet'),
      l('bilgisayar', '💻', 'Bilgisayar sorunları', 'Computerprobleme'),
      l('sosyal-medya', '📸', 'Sosyal medya', 'Soziale Medien'),
      l('tv-yayin', '📺', 'Televizyon ve yayın', 'Fernsehen und Streaming'),
    ],
  },
  {
    id: 'duygular',
    icon: '❤️',
    titleTr: 'Duygular ve fikirler',
    titleDe: 'Gefühle und Meinungen',
    lessons: [
      l('duygular', '😊', 'Duyguları ifade etmek', 'Gefühle ausdrücken'),
      l('katilmak-itiraz', '👍', 'Katılmak ve itiraz etmek', 'Zustimmen und widersprechen'),
      l('sikayet', '😤', 'Şikâyet etmek', 'Sich beschweren'),
      l('teselli', '🤗', 'Teselli etmek', 'Trösten'),
    ],
  },
  {
    id: 'para',
    icon: '💶',
    titleTr: 'Para',
    titleDe: 'Geld',
    lessons: [
      l('fiyatlar', '🏷️', 'Fiyatlar', 'Preise'),
      l('fatura', '🧾', 'Fatura ödemek', 'Rechnungen bezahlen'),
      l('tasarruf', '🐷', 'Tasarruf', 'Sparen'),
      l('borc-kredi', '💸', 'Borç, kredi, taksit', 'Schulden, Kredit, Raten'),
    ],
  },
  {
    id: 'sorunlar',
    icon: '🚨',
    titleTr: 'Sorunlar ve acil durumlar',
    titleDe: 'Probleme und Notfälle',
    lessons: [
      l('kayip-calinti', '🔍', 'Kayıp ve çalıntı', 'Verloren und gestohlen'),
      l('ariza-yolda', '⚠️', 'Arıza: evde ve yolda', 'Pannen zu Hause und unterwegs'),
      l('yangin-hirsizlik', '🔥', 'Yangın ve hırsızlık', 'Feuer und Einbruch'),
      l('yardim-cagirmak', '📞', 'Yardım çağırmak', 'Hilfe rufen'),
    ],
  },
];

/** Written lessons, one file per area. */
export const ALLTAG_LESSONS: AlltagLessonInput[] = [...EV, ...ULASIM];
