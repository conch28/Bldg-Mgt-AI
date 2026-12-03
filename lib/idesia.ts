// Idesia demo: the same AI property management we run for Skyland, shown for one Hankyu Hanshin
// community in the Philippines, under the Anabuki brand, "powered by Property Mgt AI".
//
// Community: Idesia Dasmariñas (also marketed as Idesia City), San Agustin, Dasmariñas, Cavite.
// Developer: P.A. Properties and Hankyu Hanshin Properties joint venture. Anabuki Property Management
// Group signed on to run property and HOA management across Idesia communities.
//
// Pure data and maths (no database). The real, sourced facts are only the ones in FACTS and SOURCES.
// EVERY HOUSEHOLD, NAME, REQUEST, PESO, SCORE AND BID BELOW IS ILLUSTRATIVE SAMPLE DATA, and the page
// says so. The street and block layout is a simplified sketch, not the real subdivision plan.
// This is an unofficial concept demo for a pitch; it is not an Anabuki or Hankyu Hanshin product.

export type Lang = "en" | "ja";
export type T = { en: string; ja: string };
export const t = (en: string, ja: string): T => ({ en, ja });

export const SOURCES = [
  { label: "realestatenews.ph: P.A. Properties, Japanese partners boost Idesia community management (Anabuki Property Management Group)", url: "https://realestatenews.ph/national/pa-properties-japanese-partners-boost-idesia-community-management" },
  { label: "BusinessMirror (Apr 2022): Idesia Dasmariñas becomes Idesia City, 37 ha, phases and Idesia Avenue", url: "https://businessmirror.com.ph/2022/04/26/pa-properties-hankyu-hanshin-launches-idesia-city/" },
  { label: "Inquirer: Dasmariñas project, Phase 1 11 ha, over 900 homes, Gaia, Talia and Aria models, amenity zones", url: "https://business.inquirer.net/?p=241839" },
  { label: "Malaya: first batch of Idesia Dasmariñas homes turned over; amenities under construction", url: "https://malaya.com.ph/weekly-features/property/p-a-hankyu-one-turns-over-first-batch-of-idesia-homes" },
  { label: "Daily Tribune (Feb 2025): new Idesia Heights phase, 76 Fuji homes; other Idesia communities", url: "https://tribune.net.ph/2025/02/02/pa-properties-hankyu-hanshin-launches-new-phase-of-idesia-heights-in-dasmari%C3%B1as-cavite" },
];

/** Public facts used on the page, each traceable to SOURCES. */
export const FACTS = {
  township: t("37-hectare masterplanned township", "37ヘクタールの計画都市"),
  phase1: t("Phase 1: 11 ha, over 900 homes", "第1期:11ヘクタール、900戸超"),
  models: t("Gaia single detached · Talia single attached · Aria townhouse · Fuji (Idesia Heights)", "Gaia(戸建)・Talia(二戸一)・Aria(タウンハウス)・Fuji(Idesia Heights)"),
  avenue: t("2-km Idesia Avenue and Sakura Bridge to Aguinaldo Highway", "全長2kmのIdesia AvenueとAguinaldo Highwayへ続くSakura Bridge"),
};

// ---------- Village model ----------
export type Model = "GAIA" | "TALIA" | "ARIA" | "FUJI";
export type Occ = "OWNER" | "RENTED" | "VACANT" | "BUILDING";
export type Dues = "PAID" | "DUE" | "LATE";
export type Lens = "requests" | "dues" | "happiness" | "models" | "occupancy";
export type Ticket = { cat: "water" | "drainage" | "streetlight" | "security" | "garbage" | "noise" | "landscape" | "electric"; ageH: number; slaH: number; note: T };
export type House = {
  id: string; block: number; lot: number; phase: 1 | 2 | 3; model: Model;
  x: number; z: number; w: number; d: number; h: number; rot: number;
  owner: string; occ: Occ; dues: Dues; owed: number; happy: number | null; ticket: Ticket | null;
};
export type Amenity = { id: string; kind: "clubhouse" | "pool" | "court" | "badminton" | "playground" | "pond" | "cinema" | "gate" | "commercial" | "gym" | "bridge" | "water" | "mrf"; x: number; z: number; w: number; d: number; name: T; status: T; ok: boolean };

export const MODELS: Record<Model, { name: string; kind: T; floor: number; lot: number; color: string }> = {
  GAIA: { name: "Gaia", kind: t("Single detached, 2 storeys", "戸建・2階建"), floor: 63, lot: 100, color: "#0072B2" },
  TALIA: { name: "Talia", kind: t("Single attached, 2 storeys", "二戸一・2階建"), floor: 52.25, lot: 80, color: "#009E73" },
  ARIA: { name: "Aria", kind: t("Townhouse, 2 storeys", "タウンハウス・2階建"), floor: 42, lot: 60, color: "#E69F00" },
  FUJI: { name: "Fuji", kind: t("Idesia Heights home", "Idesia Heights 住宅"), floor: 70, lot: 110, color: "#CC79A7" },
};

// Small seeded RNG so the village looks the same on every load (server and browser agree).
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

const FIRST = ["Maria", "Jose", "Ana", "Mark", "Grace", "Paolo", "Kristine", "Rhea", "Jun", "Carla", "Miguel", "Joy", "Ramon", "Liza", "Andrei", "Bea", "Nico", "Trisha", "Carlo", "Hana", "Kenji", "Aiko", "Lourdes", "Dennis"];
const LAST = ["Santos", "Reyes", "Cruz", "Bautista", "Garcia", "Mendoza", "Torres", "Flores", "Villanueva", "Ramos", "Aquino", "Castillo", "Navarro", "Dela Cruz", "Gonzales", "Tanaka", "Lim", "Soriano", "Pascual", "Domingo"];

const TICKETS: Ticket[] = [
  { cat: "water", ageH: 3, slaH: 24, note: t("Low water pressure upstairs since this morning", "今朝から2階の水圧が低い") },
  { cat: "drainage", ageH: 30, slaH: 24, note: t("Street drain clogged in front of the lot after rain", "雨のあと敷地前の側溝が詰まっている") },
  { cat: "streetlight", ageH: 14, slaH: 48, note: t("Streetlight out at the corner", "角の街灯が消えている") },
  { cat: "garbage", ageH: 6, slaH: 24, note: t("Missed garbage pickup on Tuesday", "火曜日のゴミ回収が来なかった") },
  { cat: "noise", ageH: 2, slaH: 12, note: t("Videoke past 10 PM, second night", "22時以降のカラオケ、2晩連続") },
  { cat: "landscape", ageH: 50, slaH: 72, note: t("Overgrown grass on the vacant lot next door", "隣の空き区画の雑草が伸びている") },
  { cat: "security", ageH: 1, slaH: 4, note: t("Unknown vehicle parked overnight", "見慣れない車が一晩駐車") },
  { cat: "electric", ageH: 9, slaH: 24, note: t("Meter post leaning after a truck backed into it", "トラックがぶつかりメーター柱が傾いた") },
];

/** Block layout: rows of lots either side of internal streets, north (Phase 1) and south (Phase 2) of Idesia Avenue, Heights (Phase 3) to the east. Simplified, not the real plan. */
function build(): House[] {
  const r = rng(37);
  const out: House[] = [];
  let block = 0;
  // [phase, x0, z0, street length, model mix]
  const plan: [1 | 2 | 3, number, number, number, Model[]][] = [
    [1, -50, -34, 34, ["ARIA", "ARIA", "ARIA"]], [1, -50, -22, 34, ["ARIA", "TALIA", "TALIA"]], [1, -50, -10, 34, ["TALIA", "GAIA"]],
    [1, -10, -34, 30, ["GAIA", "GAIA", "TALIA"]], [1, -10, -22, 30, ["TALIA", "ARIA"]], [1, -10, -10, 30, ["ARIA", "ARIA", "TALIA"]],
    [2, -50, 10, 34, ["ARIA", "ARIA", "TALIA"]], [2, -50, 22, 34, ["TALIA", "GAIA"]], [2, -10, 10, 26, ["GAIA", "TALIA"]], [2, -10, 22, 26, ["ARIA", "TALIA", "GAIA"]],
    [3, 28, -30, 24, ["FUJI"]], [3, 28, -18, 24, ["FUJI"]],
  ];
  for (const [phase, x0, z0, len, mix] of plan) {
    block++;
    let lotNo = 0;
    for (const side of [0, 1]) {
      let x = x0;
      for (let i = 0; ; i++) {
        const model = mix[Math.floor(r() * mix.length)];
        const w = model === "ARIA" ? 2.0 : model === "TALIA" ? 2.4 : model === "FUJI" ? 3.6 : 3.0;
        const gap = model === "ARIA" ? 0.12 : model === "TALIA" ? (i % 2 ? 0.9 : 0.1) : 1.1;
        if (x + w > x0 + len) break;
        const lot = ++lotNo;
        const roll = r();
        const occ: Occ = phase === 3 && roll < 0.35 ? "BUILDING" : roll < 0.08 ? "VACANT" : roll < 0.3 ? "RENTED" : "OWNER";
        const live = occ === "OWNER" || occ === "RENTED";
        const d2 = r();
        const dues: Dues = !live && occ === "BUILDING" ? "PAID" : d2 < 0.08 ? "LATE" : d2 < 0.2 ? "DUE" : "PAID";
        const tk = live && r() < 0.07 ? TICKETS[Math.floor(r() * TICKETS.length)] : null;
        const hp = live && r() < 0.62 ? (tk ? 2 + Math.floor(r() * 2) : r() < 0.12 ? 2 : 4 + Math.floor(r() * 2)) : null;
        out.push({
          id: `B${block}-L${lot}`, block, lot, phase, model,
          x: x + w / 2, z: z0 + (side ? 2.6 : -2.6), w, d: model === "FUJI" ? 4 : 3.4, h: model === "FUJI" ? 2.6 : 2.3, rot: side ? 0 : Math.PI,
          owner: `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`,
          occ, dues, owed: dues === "LATE" ? 2 * DUES_MONTH + 1250 : dues === "DUE" ? DUES_MONTH : 0, happy: hp, ticket: tk,
        });
        x += w + gap;
      }
    }
  }
  return out;
}

export const DUES_MONTH = 2850; // ₱ association dues a month per home (assumed sample)
export const HOUSES: House[] = build();

export const AMENITIES: Amenity[] = [
  { id: "gate", kind: "gate", x: -60, z: 0, w: 4, d: 6, name: t("Main gate & guardhouse", "正門・守衛所"), status: t("2 guards on duty · 214 entries today", "警備員2名勤務中・本日の入場214件"), ok: true },
  { id: "club", kind: "clubhouse", x: 22, z: 2, w: 8, d: 5, name: t("Clubhouse", "クラブハウス"), status: t("Function hall booked 6–10 PM (birthday)", "多目的ホール 18–22時 予約済み(誕生日会)"), ok: true },
  { id: "pool", kind: "pool", x: 22, z: 12, w: 8, d: 5, name: t("Swimming pools", "プール"), status: t("Open · chlorine 1.8 ppm, in range", "営業中・塩素1.8ppm(基準内)"), ok: true },
  { id: "gym", kind: "gym", x: 32, z: 2, w: 4, d: 4, name: t("Indoor & outdoor gym", "屋内・屋外ジム"), status: t("Treadmill 2 waiting for a part", "ランニングマシン2号機 部品待ち"), ok: false },
  { id: "court", kind: "court", x: 32, z: 12, w: 6, d: 4, name: t("Basketball court", "バスケットボールコート"), status: t("League night Thursday", "木曜はリーグ戦"), ok: true },
  { id: "badm", kind: "badminton", x: 40, z: 12, w: 4, d: 4, name: t("Covered badminton", "屋根付きバドミントン"), status: t("Free now", "現在空き"), ok: true },
  { id: "play", kind: "playground", x: 40, z: 2, w: 4, d: 4, name: t("Children's playground", "子どもの遊び場"), status: t("Monthly safety check passed", "月次安全点検 合格"), ok: true },
  { id: "pond", kind: "pond", x: 48, z: 6, w: 6, d: 8, name: t("Garden, pond & 346 m jogging path", "庭園・池・346mジョギングコース"), status: t("Pond pump serviced last week", "池のポンプ 先週点検済み"), ok: true },
  { id: "cinema", kind: "cinema", x: 22, z: 22, w: 6, d: 4, name: t("Outdoor cinema lawn", "屋外シネマ広場"), status: t("Movie night Saturday 7 PM", "土曜19時 映画の夜"), ok: true },
  { id: "comm", kind: "commercial", x: 56, z: 24, w: 12, d: 6, name: t("Idesia City Commercial lots", "Idesia City 商業区画"), status: t("Supermarket fit-out in progress", "スーパー内装工事中"), ok: true },
  { id: "water", kind: "water", x: 60, z: -10, w: 3, d: 3, name: t("Water tank & pumps", "給水タンク・ポンプ"), status: t("Pump 2 vibration rising, inspection booked", "2号ポンプ振動上昇・点検予約済み"), ok: false },
  { id: "mrf", kind: "mrf", x: 60, z: -20, w: 4, d: 3, name: t("Materials recovery facility (waste)", "資源回収施設(ゴミ)"), status: t("Collection Tue/Fri · 31% recycled", "回収 火・金・リサイクル率31%"), ok: true },
  { id: "bridge", kind: "bridge", x: 70, z: 0, w: 8, d: 3, name: t("Sakura Bridge", "Sakura Bridge"), status: t("To Aguinaldo Highway", "Aguinaldo Highwayへ"), ok: true },
];

export const CAT: Record<Ticket["cat"], T> = {
  water: t("Water", "水道"), drainage: t("Drainage", "排水"), streetlight: t("Streetlight", "街灯"), security: t("Security", "防犯"),
  garbage: t("Garbage", "ゴミ"), noise: t("Noise", "騒音"), landscape: t("Grass & trees", "植栽"), electric: t("Electric", "電気"),
};

export function stats() {
  const live = HOUSES.filter((h) => h.occ === "OWNER" || h.occ === "RENTED");
  const billed = HOUSES.filter((h) => h.occ !== "BUILDING");
  const paid = billed.filter((h) => h.dues !== "LATE").length; // paid or not yet due this month
  const happy = live.filter((h) => h.happy != null);
  const avg = happy.reduce((s, h) => s + (h.happy ?? 0), 0) / Math.max(1, happy.length);
  const open = HOUSES.filter((h) => h.ticket);
  const late = open.filter((h) => h.ticket && h.ticket.ageH > h.ticket.slaH);
  return {
    homes: HOUSES.length, live: live.length, billed: billed.length,
    collect: paid / Math.max(1, billed.length), arrears: HOUSES.reduce((s, h) => s + h.owed, 0),
    happyScore: Math.round(((avg - 1) / 4) * 100), responses: happy.length, open: open.length, late: late.length,
    rented: HOUSES.filter((h) => h.occ === "RENTED").length, building: HOUSES.filter((h) => h.occ === "BUILDING").length,
  };
}

/** HOA money for the month (sample). */
export const FINANCE = {
  month: t("November 2026", "2026年11月"),
  lines: [
    { k: t("Security (guard agency)", "警備(警備会社)"), budget: 612000, actual: 612000 },
    { k: t("Garbage & MRF", "ゴミ収集・資源回収"), budget: 148000, actual: 139500 },
    { k: t("Common-area power & water", "共用部の電気・水道"), budget: 205000, actual: 187300 },
    { k: t("Landscaping & pool upkeep", "植栽・プール管理"), budget: 176000, actual: 181200 },
    { k: t("Repairs & preventive maintenance", "修繕・予防保全"), budget: 150000, actual: 96400 },
    { k: t("Admin, insurance, software", "事務・保険・システム"), budget: 128000, actual: 124800 },
  ],
  reserve: 4_860_000, reserveTarget: 6_000_000,
};

/** Fair-price buying, built in: every purchase gets 3+ quotes, a price benchmark and red flags, visible to the HOA board. */
export type Bid = { vendor: string; price: number; score: number; flag?: T };
export type Buy = { id: string; item: T; benchmark: number; unit: T; bids: Bid[]; pick: string; why: T; saved: number; status: T };
export const BUYS: Buy[] = [
  { id: "P-118", item: t("Pool chemicals, 6 months", "プール薬品 6か月分"), benchmark: 84000, unit: t("per order", "1回発注"), pick: "Aquaclear Trading",
    bids: [{ vendor: "Aquaclear Trading", price: 81500, score: 4.6 }, { vendor: "BlueWave Supply", price: 97800, score: 4.1 }, { vendor: "Poolmasters PH", price: 99200, score: 3.9, flag: t("Same address and phone as BlueWave Supply", "BlueWave Supplyと同じ住所・電話番号") }],
    why: t("Lowest price, 3% under benchmark, good delivery record", "最安値・基準価格より3%安い・納品実績良好"), saved: 16300, status: t("Approved by 2 board members", "理事2名が承認済み") },
  { id: "P-121", item: t("Landscaping contract, 12 months", "植栽管理契約 12か月"), benchmark: 1_380_000, unit: t("per year", "年額"), pick: "GreenRoots Landscaping",
    bids: [{ vendor: "GreenRoots Landscaping", price: 1_312_000, score: 4.4 }, { vendor: "Cavite Gardens", price: 1_355_000, score: 4.0 }, { vendor: "Sunrise Agri Services", price: 1_790_000, score: 3.2, flag: t("30% above benchmark", "基準価格より30%高い") }],
    why: t("Best value, references checked, includes pond care", "最もコスパが良い・実績確認済み・池の管理込み"), saved: 68000, status: t("Waiting for HOA board vote", "理事会の投票待ち") },
  { id: "P-124", item: t("CCTV upgrade, gates and perimeter", "防犯カメラ更新(門・外周)"), benchmark: 940_000, unit: t("one-time", "一括"), pick: "SecureSight Systems",
    bids: [{ vendor: "SecureSight Systems", price: 905_000, score: 4.5 }, { vendor: "Visionguard Tech", price: 918_000, score: 4.3 }, { vendor: "Metro CCTV Works", price: 1_120_000, score: 3.6, flag: t("Quote arrived after the deadline", "締切後に見積提出") }],
    why: t("Lowest compliant bid; 3-year parts warranty", "条件を満たす最安値・部品3年保証"), saved: 35000, status: t("Contract signed, install 15 Dec", "契約済み・12月15日設置") },
];

/** Gate and security (sample). */
export const GATE = {
  entriesToday: 214, guestPasses: 46, deliveries: 71, rounds: { done: 11, due: 12 }, cctv: { online: 38, total: 40 },
  events: [
    { time: "09:12", e: t("Guest pass QR scanned: plumber for B4-L7", "ゲストQR確認:B4-L7の配管工"), ok: true },
    { time: "10:40", e: t("Delivery left at guardhouse for B2-L19, owner notified", "B2-L19宛の荷物を守衛所で預かり・住民に通知"), ok: true },
    { time: "11:05", e: t("Unknown vehicle near Block 9, guard sent, resolved in 6 min", "9ブロック付近の不審車両・警備員出動・6分で解決"), ok: true },
    { time: "13:30", e: t("Camera 17 (south fence) offline, ticket opened", "カメラ17(南側フェンス)オフライン・チケット発行"), ok: false },
  ],
};

/** Other Idesia communities on the same platform (names are public; every number is sample). */
export const PORTFOLIO = [
  { name: "Idesia Dasmariñas", where: t("Cavite", "カビテ州"), homes: 960, happy: 0, collect: 0, open: 0, here: true },
  { name: "Idesia Cabuyao", where: t("Laguna", "ラグナ州"), homes: 380, happy: 81, collect: 0.94, open: 9, here: false },
  { name: "Idesia Cabuyao East", where: t("Laguna", "ラグナ州"), homes: 260, happy: 84, collect: 0.95, open: 5, here: false },
  { name: "Idesia San Jose del Monte", where: t("Bulacan", "ブラカン州"), homes: 310, happy: 77, collect: 0.91, open: 12, here: false },
  { name: "Idesia Lipa", where: t("Batangas", "バタンガス州"), homes: 240, happy: 86, collect: 0.96, open: 4, here: false },
];

/** Today's AI briefing for the community manager, in both languages (sample, written from the figures above). */
export function briefing(lang: Lang) {
  const s = stats();
  const top = HOUSES.filter((h) => h.ticket && h.ticket.ageH > h.ticket.slaH)[0];
  if (lang === "ja") return `おはようございます。Idesia Dasmariñasの本日の報告です。まず対応が必要なのは${top ? `${top.id}の${CAT[top.ticket!.cat].ja}の件で、対応期限を過ぎています` : "期限切れの案件はありません"}。未対応の依頼は${s.open}件、うち期限超過は${s.late}件です。管理費の回収率は${Math.round(s.collect * 100)}%、住民満足度は${s.happyScore}点です。2号給水ポンプの振動が上がっているため、本日午後に点検を予約しました。南側フェンスのカメラ17がオフラインです。今日も住民の皆さまが安心して暮らせるよう、よろしくお願いします。`;
  return `Good morning po. Here is today at Idesia Dasmariñas. First thing: ${top ? `the ${CAT[top.ticket!.cat].en.toLowerCase()} request at ${top.id} is past its deadline` : "nothing is past its deadline"}. ${s.open} requests are open, ${s.late} of them late. Dues collection is at ${Math.round(s.collect * 100)} percent and resident happiness is ${s.happyScore} out of 100. Water pump 2 is vibrating more than usual, so an inspection is booked this afternoon. Camera 17 on the south fence is offline. Let's make today an easy one for our residents.`;
}

/** Canned resident questions for the phone demo (no API call needed, works with no AI key). */
export const ASK: { q: T; a: T }[] = [
  { q: t("When is garbage collection?", "ゴミ回収はいつですか?"), a: t("Tuesdays and Fridays, 7 AM po. Please segregate: biodegradable in green, recyclables in blue. Missed a pickup? Tap Report and I'll send the truck back.", "毎週火曜と金曜の朝7時です。生ゴミは緑、資源ゴミは青の袋に分けてください。回収漏れは「報告」からどうぞ。") },
  { q: t("How much do I owe?", "管理費の残高は?"), a: t(`Your November dues of ₱${DUES_MONTH.toLocaleString("en-PH")} are paid. Thank you po! December is due on the 10th; I can remind you on the 8th.`, `11月分の管理費 ₱${DUES_MONTH.toLocaleString("en-PH")} はお支払い済みです。ありがとうございます。12月分は10日が期限です。8日にお知らせしましょうか?`) },
  { q: t("Can I book the clubhouse?", "クラブハウスを予約できますか?"), a: t("Yes po. The function hall is free Sunday 2–6 PM. Shall I hold it for you? The ₱1,500 deposit is refundable.", "はい。多目的ホールは日曜14–18時が空いています。仮予約しましょうか?保証金₱1,500は返金されます。") },
];

/** Resident moments for the happiness section (sample quotes). */
export const VOICES: { who: string; score: number; text: T }[] = [
  { who: "B3-L14", score: 5, text: t("The streetlight was fixed the same night. Salamat po!", "街灯がその日の夜に直りました。ありがとう!") },
  { who: "B7-L22", score: 4, text: t("Love the QR guest pass, my visitors don't wait at the gate anymore.", "QRゲストパスのおかげで来客が門で待たなくなりました。") },
  { who: "B9-L5", score: 2, text: t("Drain in front of our house floods every heavy rain.", "大雨のたびに家の前の側溝があふれます。") },
];
