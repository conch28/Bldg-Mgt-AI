// Every module of the Skyland app, re-told for an Idesia village, as clickable sample screens in
// English and Japanese. Pure sample data for the /idesia concept demo; nothing is saved.
import { t, type T } from "./idesia";

export type Role = "resident" | "board" | "manager" | "guard" | "hq";
export type Tone = "ok" | "warn" | "bad" | "acc" | "mut";
export type Row = { title: T; sub?: T; tag?: [T, Tone]; right?: string };
export type Mod = {
  id: string; icon: string; name: T; desc: T; roles: Role[];
  kpis?: [string, T][]; rowsTitle?: T; rows?: Row[];
  actions?: { label: T; toast: T; pri?: boolean }[];
  form?: { label: T; options: T[]; button: T; toast: T };
  note?: T;
};

const ok = (en: string, ja: string): [T, Tone] => [t(en, ja), "ok"];
const warn = (en: string, ja: string): [T, Tone] => [t(en, ja), "warn"];
const bad = (en: string, ja: string): [T, Tone] => [t(en, ja), "bad"];
const acc = (en: string, ja: string): [T, Tone] => [t(en, ja), "acc"];

export const MODULES: Mod[] = [
  // ---------- Resident ----------
  { id: "dues", icon: "💳", roles: ["resident"], name: t("Bills & dues", "管理費・請求"), desc: t("Pay by GCash, Maya or card; every receipt kept", "GCash・Maya・カードで支払い、領収書を保管"),
    kpis: [["₱2,850", t("December dues", "12月分 管理費")], ["Dec 10", t("Due date", "期限")], ["12/12", t("Months paid on time", "期限内支払の月数")]],
    rowsTitle: t("Payment history", "支払い履歴"),
    rows: [{ title: t("November dues", "11月分 管理費"), sub: t("GCash · Nov 6", "GCash・11/6"), right: "₱2,850", tag: ok("Paid", "支払済") }, { title: t("Water (sub-meter) Nov", "水道(子メーター)11月"), sub: t("Maya · Nov 8", "Maya・11/8"), right: "₱612", tag: ok("Paid", "支払済") }, { title: t("Clubhouse deposit", "クラブハウス保証金"), sub: t("Refunded Oct 30", "10/30 返金済"), right: "₱1,500", tag: acc("Refunded", "返金済") }],
    actions: [{ label: t("Pay ₱2,850 now", "₱2,850を今すぐ支払う"), toast: t("Paid. Official receipt emailed, HOA ledger updated at once.", "支払い完了。公式領収書をメール送信し、管理組合の帳簿も即時更新。"), pri: true }, { label: t("Turn on auto-pay", "自動支払いをオン"), toast: t("Auto-pay on: we'll charge GCash on the 5th and text you first.", "自動支払いをオンにしました。毎月5日にGCashで支払い、事前にSMSでお知らせします。") }] },
  { id: "report", icon: "📷", roles: ["resident"], name: t("Report a problem", "不具合の報告"), desc: t("One photo; AI sorts it and sends the right person", "写真1枚でAIが分類し担当者を手配"),
    form: { label: t("What's wrong?", "どんな問題ですか?"), options: [t("Clogged drain", "側溝の詰まり"), t("Streetlight out", "街灯が消えている"), t("Water leak on the street", "道路の水漏れ"), t("Stray animals", "野良犬・野良猫"), t("Something else", "その他")], button: t("Send with photo", "写真付きで送信"), toast: t("Got it po! AI opened request R-2291 (drainage), technician ETA 2:30 PM. We'll text you when it's fixed.", "受け付けました!AIが依頼R-2291(排水)を作成、技術者は14:30到着予定。完了時にSMSでお知らせします。") },
    rowsTitle: t("Your recent requests", "最近の依頼"), rows: [{ title: t("Streetlight, corner of Block 3", "3ブロック角の街灯"), sub: t("Fixed in 5 h · you rated ★★★★★", "5時間で修理・評価★5"), tag: ok("Done", "完了") }, { title: t("Grass cutting, vacant lot", "空き区画の草刈り"), sub: t("Scheduled Saturday", "土曜に予定"), tag: warn("Scheduled", "予定") }] },
  { id: "concerns", icon: "🗣️", roles: ["resident"], name: t("My concerns", "ご意見・ご相談"), desc: t("Raise an issue; AI routes it to management, a committee or the board", "AIが管理会社・委員会・理事会へ振り分け"),
    rows: [{ title: t("Videoke after 10 PM, Block 6", "6ブロック 22時以降のカラオケ"), sub: t("Routed to management · house rule 4.2 · neighbour reminded politely", "管理会社へ・規約4.2・近隣へ丁寧に注意"), tag: ok("Resolved", "解決") }, { title: t("Proposal: speed bumps on Idesia Avenue", "提案:Idesia Avenueにスピードバンプ"), sub: t("Routed to the HOA board · on next meeting's agenda", "理事会へ・次回会議の議題"), tag: acc("On agenda", "議題入り") }],
    actions: [{ label: t("Raise a new concern", "新しく相談する"), toast: t("AI suggests: this is for the Security Committee. You'll get a reply within 48 hours.", "AIの判断:防犯委員会の担当です。48時間以内に回答します。"), pri: true }] },
  { id: "updates", icon: "📣", roles: ["resident"], name: t("Village updates", "お知らせ"), desc: t("Announcements in English, Filipino and Japanese", "英語・フィリピン語・日本語でお知らせ"),
    rows: [{ title: t("Water interruption Thu 1–4 PM (pump service)", "木曜13–16時 断水(ポンプ点検)"), sub: t("Sent by SMS, app and Messenger · read by 81%", "SMS・アプリ・Messengerで配信・既読81%"), tag: warn("Important", "重要") }, { title: t("Christmas lantern contest, Dec 20", "12/20 クリスマス・ランタンコンテスト"), sub: t("Join by Dec 15 at the clubhouse", "12/15までにクラブハウスで申込"), tag: acc("Event", "イベント") }, { title: t("Garbage: Tue & Fri, segregate please po", "ゴミ回収:火・金、分別をお願いします"), sub: t("Pinned", "固定表示") }] },
  { id: "passes", icon: "🎟️", roles: ["resident", "guard"], name: t("Guest & delivery passes", "来客・配達パス"), desc: t("QR passes so guests never wait at the gate", "QRパスで門での待ち時間ゼロ"),
    form: { label: t("Pass for", "パスの種類"), options: [t("Guest (today)", "来客(本日)"), t("Delivery (Lazada/Shopee)", "配達(Lazada/Shopee)"), t("Contractor (3 days)", "業者(3日間)"), t("Overnight guest", "宿泊客")], button: t("Create QR pass", "QRパスを作成"), toast: t("QR pass created and shared by Messenger. Code: IDS-7Q4K. The guard checks the photo at the gate.", "QRパスを作成しMessengerで共有。コード:IDS-7Q4K。門で警備員が写真を確認します。") },
    rows: [{ title: t("Plumber · Mang Rudy", "配管工・Rudyさん"), sub: t("Today 9 AM–5 PM", "本日9–17時"), tag: ok("Inside now", "入場中") }, { title: t("Lazada delivery", "Lazada配達"), sub: t("Left at guardhouse 10:40", "10:40 守衛所で預かり"), tag: acc("Pick up", "受取待ち") }] },
  { id: "amenities", icon: "🏊", roles: ["resident", "manager"], name: t("Book an amenity", "施設予約"), desc: t("Clubhouse, pools, courts, function hall", "クラブハウス・プール・コート・ホール"),
    rows: [{ title: t("Function hall", "多目的ホール"), sub: t("Sun 2–6 PM free · ₱1,500 deposit", "日曜14–18時 空き・保証金₱1,500"), tag: ok("Available", "空き") }, { title: t("Basketball court", "バスケットボールコート"), sub: t("Thu 6–9 PM league", "木曜18–21時 リーグ戦"), tag: warn("Booked", "予約済") }, { title: t("Lap pool lane", "プール(レーン)"), sub: t("Daily 6–8 AM", "毎日6–8時"), tag: ok("Available", "空き") }, { title: t("Badminton (covered)", "屋根付きバドミントン"), sub: t("Free now", "現在空き"), tag: ok("Available", "空き") }],
    actions: [{ label: t("Book function hall Sunday", "日曜にホールを予約"), toast: t("Booked! QR confirmation sent. Deposit refunded after the hall is checked.", "予約完了!QR確認を送信。点検後に保証金を返金します。"), pri: true }] },
  { id: "services", icon: "🧽", roles: ["resident"], name: t("Home services", "住まいのサービス"), desc: t("Vetted aircon, cleaning, pest control, plumbing", "審査済みのエアコン・清掃・害虫駆除・配管"),
    rows: [{ title: t("Aircon cleaning (split type)", "エアコン清掃(壁掛け)"), sub: t("From ₱1,200 · 4.8★ · 312 jobs here", "₱1,200〜・4.8★・当地で312件"), right: "₱1,200" }, { title: t("General pest control", "害虫駆除"), sub: t("₱1,800 · 4.7★", "₱1,800・4.7★"), right: "₱1,800" }, { title: t("Plumbing visit", "配管修理"), sub: t("₱500 call-out · 4.6★", "出張費₱500・4.6★"), right: "₱500" }],
    actions: [{ label: t("Book aircon cleaning", "エアコン清掃を予約"), toast: t("Booked for Saturday 10 AM. Gate pass for the technician made automatically.", "土曜10時に予約。技術者用の入場パスも自動作成。"), pri: true }] },
  { id: "permits", icon: "🏗️", roles: ["resident", "manager"], name: t("Renovation & move-in", "改修・入居手続き"), desc: t("Permits, bonds and work hours online", "許可・保証金・作業時間をオンラインで"),
    rows: [{ title: t("Rear extension, B5-L18", "B5-L18 裏側の増築"), sub: t("Plans checked against the deed of restrictions · bond ₱20,000", "制限条項と照合済み・保証金₱20,000"), tag: acc("Under review", "審査中") }, { title: t("Move-in, B11-L4 (new owner)", "B11-L4 入居(新オーナー)"), sub: t("Truck pass Sat 8 AM–12 NN", "トラック入場 土曜8–12時"), tag: ok("Approved", "承認済") }],
    actions: [{ label: t("Apply for a permit", "許可を申請"), toast: t("Application sent. AI pre-checked setbacks and height: all within the rules.", "申請しました。AIが後退距離・高さを事前確認:規約内です。"), pri: true }] },
  { id: "pets", icon: "🐾", roles: ["resident", "guard"], name: t("Pets & vehicles", "ペット・車両"), desc: t("Car stickers, RFID gate tags, pet registry", "車両ステッカー・RFIDタグ・ペット登録"),
    rows: [{ title: t("Toyota Vios · NBC 4821", "トヨタ Vios・NBC 4821"), sub: t("RFID tag active · sticker 2026", "RFID有効・2026年ステッカー"), tag: ok("Active", "有効") }, { title: t("Mochi (Shih Tzu)", "モチ(シーズー)"), sub: t("Rabies shot valid to Aug 2027", "狂犬病予防接種 2027年8月まで有効"), tag: ok("Registered", "登録済") }],
    actions: [{ label: t("Add a vehicle", "車両を追加"), toast: t("Vehicle added. Pick up your RFID tag at the guardhouse anytime.", "車両を追加しました。RFIDタグは守衛所でいつでも受取可能。") }] },
  { id: "neighbors", icon: "🎉", roles: ["resident"], name: t("Neighbours & events", "ご近所・イベント"), desc: t("Events, kudos and community groups", "イベント・感謝・コミュニティ"),
    rows: [{ title: t("Zumba at the clubhouse lawn", "クラブハウス芝生でズンバ"), sub: t("Sat 6 AM · 34 going", "土曜6時・34人参加"), tag: acc("Join", "参加") }, { title: t("Movie night: outdoor cinema", "映画の夜:屋外シネマ"), sub: t("Sat 7 PM · family film", "土曜19時・ファミリー映画"), tag: acc("Join", "参加") }, { title: t("Kudos to guard Edwin", "警備員Edwinさんに感謝"), sub: t("“Helped my lola get home in the rain” · 52 ❤️", "「雨の中、祖母を家まで送ってくれた」・52❤️") }] },
  { id: "market", icon: "🛍️", roles: ["resident"], name: t("Marketplace, lost & found", "マーケット・落とし物"), desc: t("Buy, sell and find lost things inside the village", "ビレッジ内での売買・落とし物"),
    rows: [{ title: t("Homemade ube halaya", "手作りウベハラヤ"), sub: t("B2-L9 · ₱250/jar", "B2-L9・1瓶₱250"), right: "₱250" }, { title: t("Kid's bike, like new", "子ども用自転車(美品)"), sub: t("B7-L3", "B7-L3"), right: "₱2,500" }, { title: t("Found: house keys near the pool", "落とし物:プール付近で鍵"), sub: t("At the guardhouse", "守衛所で保管"), tag: warn("Found", "保管中") }] },
  { id: "voting", icon: "🗳️", roles: ["resident", "board"], name: t("Voting & proxies", "投票・委任状"), desc: t("HOA elections and polls with quorum tracking", "理事選挙・アンケートと定足数の管理"),
    kpis: [["58%", t("Quorum reached", "定足数の達成率")], ["412", t("Votes and proxies", "投票・委任状")], ["Jan 18", t("HOA election", "理事選挙")]],
    rows: [{ title: t("Speed bumps on Idesia Avenue?", "Idesia Avenueにスピードバンプを設置?"), sub: t("Yes 71% · No 29% · closes Fri", "賛成71%・反対29%・金曜締切"), tag: acc("Open", "受付中") }, { title: t("2027 budget approval", "2027年度予算の承認"), sub: t("Board approved; residents' comments open", "理事会承認済・住民の意見受付中"), tag: ok("Approved", "承認") }],
    actions: [{ label: t("Vote now", "今すぐ投票"), toast: t("Your vote is recorded with a receipt. Results are visible to all homeowners.", "投票を記録し控えを発行しました。結果は全住民が閲覧できます。"), pri: true }, { label: t("Give a proxy", "委任状を提出"), toast: t("Proxy signed digitally for the Jan 18 election.", "1/18選挙の委任状を電子署名しました。") }] },
  { id: "rules", icon: "📘", roles: ["resident", "board"], name: t("House rules & deed restrictions", "管理規約・制限条項"), desc: t("Plain-language rules; Ask AI cites the exact clause", "わかりやすい規約。AIが該当条文を引用"),
    rows: [{ title: t("Quiet hours 10 PM–6 AM", "静粛時間 22時–6時"), sub: t("Rule 4.2 · first reminder friendly, then ₱500", "規約4.2・初回は注意、その後₱500") }, { title: t("Setbacks and fences", "後退距離・フェンス"), sub: t("Deed of restrictions §7 · max fence 1.5 m front", "制限条項§7・前面フェンス最大1.5m") }, { title: t("Pets on a leash in common areas", "共用部ではペットにリード"), sub: t("Rule 6.1", "規約6.1") }],
    note: t("Based on RA 9904 (Magna Carta for Homeowners and HOAs) and DHSUD rules; sample text, not Idesia's actual rules.", "RA 9904(住宅所有者・HOA憲章)とDHSUD規則に基づくサンプル文。Idesiaの実際の規約ではありません。") },
  { id: "docs", icon: "🗂️", roles: ["resident", "board", "hq"], name: t("Documents", "書類"), desc: t("Bylaws, minutes, audited financials, contracts", "定款・議事録・監査済み決算・契約書"),
    rows: [{ title: t("HOA bylaws (DHSUD-registered)", "HOA定款(DHSUD登録済)"), sub: t("PDF · EN / JA summary", "PDF・英日要約") }, { title: t("Board minutes, November", "11月 理事会議事録"), sub: t("AI-drafted, approved by secretary", "AI作成・書記承認済") }, { title: t("Audited financial statements 2025", "2025年 監査済み財務諸表"), sub: t("External auditor", "外部監査人") }, { title: t("Security agency contract", "警備会社との契約"), sub: t("Ends Jun 2027", "2027年6月満了") }] },
  { id: "typhoon", icon: "🌀", roles: ["resident", "manager", "board"], name: t("Typhoon & safety", "台風・防災"), desc: t("PAGASA alerts, evacuation info, check-ins", "PAGASA警報・避難情報・安否確認"),
    rows: [{ title: t("Evacuation point: clubhouse", "避難場所:クラブハウス"), sub: t("Generator, water, first aid ready", "発電機・水・救急用品準備済") }, { title: t("Safe check-in", "安否確認"), sub: t("Tap 'I'm safe' during a storm; no answer → guard visits", "台風時に「無事」をタップ、未回答→警備員が訪問") }, { title: t("Elderly & PWD list", "高齢者・障がい者リスト"), sub: t("23 homes get a call first", "23世帯に優先連絡") }],
    actions: [{ label: t("I'm safe", "無事です"), toast: t("Thanks po! Marked safe. Your family can see it too.", "ありがとうございます!無事を記録しました。ご家族も確認できます。"), pri: true }] },
  { id: "sos", icon: "🚨", roles: ["resident", "guard", "manager"], name: t("Emergency SOS", "緊急SOS"), desc: t("One tap brings the nearest guard", "ワンタップで最寄りの警備員が駆けつけ"),
    kpis: [["2 min 40 s", t("Average guard arrival", "警備員の平均到着時間")], ["0", t("Open SOS now", "対応中のSOS")]],
    actions: [{ label: t("Test SOS (demo)", "SOSをテスト(デモ)"), toast: t("Demo SOS: Guard Edwin is on the way (ETA 2 min). Emergency contact texted.", "デモSOS:警備員Edwinが向かっています(2分)。緊急連絡先にSMS送信。"), pri: true }] },

  // ---------- HOA board ----------
  { id: "collections", icon: "💰", roles: ["board", "manager"], name: t("Dues & collections", "管理費の回収"), desc: t("Who has paid, polite reminders, payment plans", "支払状況・丁寧なリマインド・分割払い"),
    kpis: [["90%", t("Paid on time", "期限内支払率")], ["₱230k", t("Late dues", "滞納額")], ["14", t("On payment plans", "分割払い中")]],
    rows: [{ title: t("Reminder 1 (friendly, Day 3)", "リマインド1(丁寧、3日目)"), sub: t("Sent to 18 homes · 11 paid within 48 h", "18世帯へ送信・48時間以内に11世帯支払"), tag: ok("Working", "効果あり") }, { title: t("Reminder 2 (Day 15, with plan offer)", "リマインド2(15日目、分割提案)"), sub: t("7 homes", "7世帯"), tag: warn("Sent", "送信済") }, { title: t("Board review (60+ days)", "理事会確認(60日超)"), sub: t("3 homes · no names shown to residents", "3世帯・住民には氏名非公開"), tag: bad("Review", "要確認") }] },
  { id: "meetings", icon: "📝", roles: ["board", "hq"], name: t("Board meetings", "理事会"), desc: t("AI agenda, minutes and action items", "AIが議題・議事録・アクションを作成"),
    rows: [{ title: t("Dec 9 board meeting", "12/9 理事会"), sub: t("Agenda: speed bumps, landscaping contract, 2027 budget", "議題:スピードバンプ・植栽契約・2027年度予算"), tag: acc("Agenda ready", "議題準備済") }, { title: t("Action: get 3 quotes for speed bumps", "宿題:スピードバンプの見積3社"), sub: t("Owner: manager · due Dec 6", "担当:管理担当・12/6期限"), tag: warn("In progress", "対応中") }],
    actions: [{ label: t("Write minutes from recording", "録音から議事録を作成"), toast: t("Minutes drafted in English and Japanese in 40 seconds, ready for the secretary.", "40秒で英語・日本語の議事録を作成。書記の確認待ちです。"), pri: true }] },
  { id: "comms", icon: "✍️", roles: ["board", "manager"], name: t("Resident updates (AI drafts)", "住民へのお知らせ(AI作成)"), desc: t("AI drafts, a person approves, it sends on schedule", "AIが下書き、人が承認、予定通り配信"),
    rows: [{ title: t("Water interruption notice", "断水のお知らせ"), sub: t("Urgent template · sent automatically · manager notified", "緊急テンプレート・自動送信・管理担当に通知"), tag: ok("Sent", "送信済") }, { title: t("December newsletter", "12月のニュースレター"), sub: t("AI draft in EN / Filipino / JA · waiting for approval", "英語・フィリピン語・日本語でAI作成・承認待ち"), tag: warn("Approve", "承認待ち") }],
    actions: [{ label: t("Approve and schedule", "承認して予約配信"), toast: t("Approved. Goes out Friday 9 AM by app, SMS and Messenger.", "承認しました。金曜9時にアプリ・SMS・Messengerで配信。"), pri: true }] },
  { id: "vendors", icon: "🤝", roles: ["board", "manager"], name: t("Vendors & contracts", "業者・契約"), desc: t("Every contract, rating and renewal date", "契約・評価・更新日をすべて管理"),
    rows: [{ title: t("SafeGuard Security Agency", "SafeGuard警備会社"), sub: t("12 guards · 4.5★ · ends Jun 2027", "警備員12名・4.5★・2027年6月満了"), tag: ok("Good", "良好") }, { title: t("GreenRoots Landscaping", "GreenRoots植栽"), sub: t("New contract pending vote", "新契約 投票待ち"), tag: warn("Renewal", "更新") }, { title: t("Cavite Waste Haulers", "カビテ廃棄物収集"), sub: t("2 missed pickups in Nov → penalty applied", "11月に回収漏れ2回→違約金適用"), tag: bad("Watch", "要注意") }] },
  { id: "accounting", icon: "🧾", roles: ["board", "manager", "hq"], name: t("Accounting & deadlines", "会計・期限管理"), desc: t("BIR, DHSUD and permit deadlines never missed", "BIR・DHSUD・許可の期限を厳守"),
    rows: [{ title: t("BIR 1601-EQ (withholding)", "BIR 1601-EQ(源泉税)"), sub: t("Due Jan 31 · draft ready", "1/31期限・下書き済"), tag: ok("On track", "順調") }, { title: t("DHSUD annual HOA report", "DHSUD 年次HOA報告"), sub: t("Due Mar 31 · 70% prepared", "3/31期限・70%準備済"), tag: acc("Preparing", "準備中") }, { title: t("Pool sanitary permit", "プール衛生許可"), sub: t("Renew by Jan 15", "1/15までに更新"), tag: warn("Soon", "間近") }] },
  { id: "protection", icon: "🛡️", roles: ["board", "hq"], name: t("Protection & accountability", "保護・説明責任"), desc: t("No cash handling, fidelity bond, 24-hour incident clock", "現金取扱いなし・身元保証保険・24時間報告"),
    rows: [{ title: t("No cash collected by staff", "スタッフは現金を扱いません"), sub: t("All payments go straight to the HOA bank account", "全額が管理組合の口座へ直接入金"), tag: ok("Always", "常時") }, { title: t("Fidelity guarantee insurance", "身元信用保険"), sub: t("Covers ₱2M per staff member", "スタッフ1名あたり₱2M補償"), tag: ok("Active", "有効") }, { title: t("Incident report within 24 h", "24時間以内の事故報告"), sub: t("Last 12 months: 100% on time", "過去12か月:100%期限内"), tag: ok("100%", "100%") }] },
  { id: "datacenter", icon: "📊", roles: ["board", "manager", "hq"], name: t("Data center", "データセンター"), desc: t("Every record checked, owners of each data point named", "全記録をチェックし、データごとに責任者を明確化"),
    kpis: [["98.6%", t("Records complete", "記録の完全性")], ["3", t("Open data issues", "未解決のデータ課題")], ["Daily", t("Backups", "バックアップ")]] },

  // ---------- Anabuki manager ----------
  { id: "workorders", icon: "🛠️", roles: ["manager"], name: t("Work orders", "作業指示"), desc: t("Assign, track and close jobs with photo proof", "写真付きで作業を手配・追跡・完了"),
    kpis: [["412", t("Closed this month", "今月の完了件数")], ["4.2 h", t("Average fix time", "平均対応時間")], ["4.7★", t("Resident rating", "住民評価")]],
    rows: [{ title: t("R-2288 Drain clog, B9-L5", "R-2288 側溝詰まり B9-L5"), sub: t("Tech Ramon · before/after photos required", "技術者Ramon・作業前後の写真必須"), tag: bad("Late", "期限超過") }, { title: t("R-2290 Streetlight, Block 12", "R-2290 街灯 12ブロック"), sub: t("Electrician booked 4 PM", "電気工事士 16時予約"), tag: warn("Today", "本日") }] },
  { id: "pm", icon: "📅", roles: ["manager"], name: t("Preventive maintenance", "予防保全"), desc: t("Calendar for pumps, gates, pool, generator, drains", "ポンプ・門・プール・発電機・側溝の点検予定"),
    rows: [{ title: t("Water pump 2 vibration check", "2号ポンプの振動点検"), sub: t("Today 2 PM · AI flagged rising vibration", "本日14時・AIが振動上昇を検知"), tag: warn("Today", "本日") }, { title: t("Drain declogging, Phase 2", "第2期 側溝清掃"), sub: t("Before every forecast storm", "台風予報のたびに実施"), tag: ok("Done Nov 28", "11/28完了") }, { title: t("Gate barrier motor service", "ゲートバー モーター点検"), sub: t("Monthly", "毎月"), tag: acc("Dec 12", "12/12") }] },
  { id: "equipment", icon: "⚙️", roles: ["manager", "hq"], name: t("Equipment health", "設備の健康状態"), desc: t("Sensors on pumps, generator, gates and CCTV", "ポンプ・発電機・門・カメラのセンサー"),
    rows: [{ title: t("Water pump 2", "2号給水ポンプ"), sub: t("Vibration 7.1 mm/s (limit 7.1) · bearing wear likely", "振動7.1mm/s(上限7.1)・ベアリング摩耗の可能性"), tag: warn("Watch", "注意") }, { title: t("Standby generator 150 kVA", "予備発電機 150kVA"), sub: t("Weekly test OK · fuel 82%", "週次試運転OK・燃料82%"), tag: ok("Healthy", "正常") }, { title: t("Main gate RFID barrier", "正門RFIDゲート"), sub: t("1,180 cycles/day", "1日1,180回作動"), tag: ok("Healthy", "正常") }, { title: t("CCTV camera 17", "カメラ17"), sub: t("Offline since 1:30 PM", "13:30からオフライン"), tag: bad("Down", "停止") }] },
  { id: "energy", icon: "⚡", roles: ["manager", "board"], name: t("Energy & water", "電気・水道"), desc: t("Streetlights, pumps and clubhouse use, with savings", "街灯・ポンプ・クラブハウスの使用量と削減"),
    kpis: [["−18%", t("Common-area power vs last year", "共用部の電力(前年比)")], ["₱18k", t("Saved this month", "今月の削減額")], ["3.1%", t("Water lost to leaks", "漏水率")]],
    rows: [{ title: t("LED streetlights on dusk-to-dawn sensors", "LED街灯を日没〜日の出センサーで制御"), sub: t("Saves ₱9,400/month", "月₱9,400削減"), tag: ok("Done", "実施済") }, { title: t("Pool pump runs off-peak", "プールポンプをオフピーク運転"), sub: t("Saves ₱4,100/month", "月₱4,100削減"), tag: ok("Done", "実施済") }, { title: t("Leak found on Block 8 main", "8ブロック本管で漏水を発見"), sub: t("Night flow 2.4 m³/h → repair booked", "夜間流量2.4m³/h→修理予約"), tag: warn("Fixing", "修理中") }] },
  { id: "channels", icon: "💬", roles: ["manager"], name: t("Messenger & Viber AI inbox", "Messenger・Viber AI受付"), desc: t("AI answers residents 24/7 and hands over to a person", "AIが24時間回答し、必要に応じて担当者へ"),
    kpis: [["1,240", t("Messages this month", "今月のメッセージ")], ["83%", t("Answered by AI", "AIが回答")], ["38 s", t("Average reply", "平均返信時間")]],
    rows: [{ title: t("“Pwede po bang magpa-gate pass for my tita?”", "「おばのゲートパスをお願いできますか?」"), sub: t("AI made the QR pass · 20 s", "AIがQRパス作成・20秒"), tag: ok("AI", "AI") }, { title: t("“The drain in front of us is flooding”", "「家の前の側溝があふれています」"), sub: t("AI opened R-2291 and alerted the manager", "AIがR-2291を作成し管理担当へ通知"), tag: acc("Handed over", "引継ぎ") }] },
  { id: "turnover", icon: "🔑", roles: ["manager", "hq"], name: t("New home turnover", "新築住宅の引渡し"), desc: t("Punch lists and warranty claims with the developer", "デベロッパーとの手直し・保証対応"),
    kpis: [["7", t("Homes being built", "建築中の住宅")], ["12", t("Turnovers this quarter", "今四半期の引渡し")], ["96%", t("Punch items closed in 30 days", "30日以内の手直し完了率")]],
    rows: [{ title: t("B11-L6 · Fuji", "B11-L6・Fuji"), sub: t("Inspection Dec 7 · 4 punch items", "12/7検査・手直し4件"), tag: acc("Scheduled", "予定") }, { title: t("B12-L2 · Fuji", "B12-L2・Fuji"), sub: t("Warranty: roof leak, developer fixing", "保証:屋根の雨漏り、デベロッパー対応中"), tag: warn("Warranty", "保証対応") }] },
  { id: "staff", icon: "👷", roles: ["manager", "hq"], name: t("Staff tasks & data scores", "スタッフの業務・データ評価"), desc: t("Daily checklists, spot checks and bonus-only scores", "日次チェック・抜き打ち確認・賞与のみの評価"),
    rows: [{ title: t("Guard team", "警備チーム"), sub: t("Rounds 11/12 · data score 96", "巡回11/12・データ評価96"), tag: ok("Good", "良好") }, { title: t("Maintenance team", "保守チーム"), sub: t("Photos on 98% of jobs · score 94", "作業写真98%・評価94"), tag: ok("Good", "良好") }, { title: t("Admin office", "管理事務所"), sub: t("2 receipts missing scans", "領収書2件 スキャン未完"), tag: warn("Fix today", "本日対応") }] },

  // ---------- Guard ----------
  { id: "frontdesk", icon: "🛂", roles: ["guard"], name: t("Gate front desk", "門の受付"), desc: t("Scan QR, check the photo, log the plate", "QRを読み取り、写真を確認、ナンバーを記録"),
    form: { label: t("Scan or type pass code", "パスコードを読み取り・入力"), options: [t("IDS-7Q4K (guest of B3-L14)", "IDS-7Q4K(B3-L14の来客)"), t("IDS-2M9P (contractor)", "IDS-2M9P(業者)"), t("Unknown visitor (no pass)", "パスなしの訪問者")], button: t("Check", "確認"), toast: t("✓ Valid: Ana Cruz, guest of Grace (B3-L14). Photo matches. Grace notified that her guest arrived.", "✓ 有効:Ana Cruzさん(B3-L14 Graceさんの来客)。写真一致。Graceさんに到着を通知しました。") },
    kpis: [["214", t("Entries today", "本日の入場")], ["46", t("QR passes", "QRパス")], ["71", t("Deliveries", "配達")]] },
  { id: "rounds", icon: "🚶", roles: ["guard", "manager"], name: t("Guard rounds", "巡回"), desc: t("Scan checkpoints; missed ones alert the manager", "チェックポイントを読み取り、未巡回は管理担当へ通知"),
    rows: [{ title: t("Round 11 · 8 PM", "巡回11・20時"), sub: t("12/12 checkpoints · 1 note: open gate at B4", "12/12地点・メモ1件:B4の門が開放"), tag: ok("Complete", "完了") }, { title: t("Round 12 · 10 PM", "巡回12・22時"), sub: t("Due now", "実施時間"), tag: warn("Due", "実施待ち") }],
    actions: [{ label: t("Start round 12", "巡回12を開始"), toast: t("Round started. Scan checkpoint 1 at the main gate.", "巡回を開始しました。正門のチェックポイント1を読み取ってください。"), pri: true }] },
  { id: "deliveries", icon: "📦", roles: ["guard"], name: t("Deliveries & parcels", "配達・荷物"), desc: t("Log parcels, residents get a photo and pickup code", "荷物を記録し、住民に写真と受取コードを送信"),
    rows: [{ title: t("Shopee parcel for B2-L19", "B2-L19宛 Shopeeの荷物"), sub: t("Photo sent · code 4471", "写真送信・コード4471"), tag: acc("Waiting", "受取待ち") }, { title: t("LBC box for B7-L22", "B7-L22宛 LBCの箱"), sub: t("Picked up 11:20", "11:20 受取済"), tag: ok("Picked up", "受取済") }] },
  { id: "incident", icon: "📋", roles: ["guard", "manager"], name: t("Incident reports", "事故・事件報告"), desc: t("Voice-to-report in Filipino; AI writes the English and Japanese", "フィリピン語で音声入力、AIが英語・日本語で報告書作成"),
    rows: [{ title: t("Unknown vehicle near Block 9", "9ブロック付近の不審車両"), sub: t("Resolved in 6 min · plate logged · report filed", "6分で解決・ナンバー記録・報告済"), tag: ok("Closed", "完了") }],
    actions: [{ label: t("Record a report (voice)", "音声で報告を記録"), toast: t("Recorded. AI wrote the report in English and Japanese; manager notified.", "記録しました。AIが英語・日本語で報告書を作成し、管理担当へ通知。"), pri: true }] },

  // ---------- Hankyu Hanshin HQ ----------
  { id: "quality", icon: "🇯🇵", roles: ["hq"], name: t("Japanese-standard quality audit", "日本基準の品質監査"), desc: t("Monthly checklist scored the Anabuki way", "穴吹方式の月次チェックリスト"),
    kpis: [["94/100", t("Quality score", "品質スコア")], ["38/40", t("Checklist items met", "達成項目")]],
    rows: [{ title: t("Cleanliness of common areas", "共用部の清掃状態"), sub: t("Photo audit, 20 spots", "写真監査 20箇所"), tag: ok("Pass", "合格") }, { title: t("Response to residents within 24 h", "24時間以内の住民対応"), sub: t("98.7%", "98.7%"), tag: ok("Pass", "合格") }, { title: t("Landscaping standard", "植栽基準"), sub: t("2 spots below standard", "2箇所が基準未満"), tag: warn("Improve", "要改善") }] },
  { id: "risk", icon: "⚠️", roles: ["hq", "board"], name: t("Risk register", "リスク一覧"), desc: t("Top risks with owners and due dates", "主要リスクと責任者・期限"),
    rows: [{ title: t("Flooding in Phase 2 during typhoons", "台風時の第2期の浸水"), sub: t("Drain upgrade proposal ₱1.2M · board vote Jan", "側溝改修案₱1.2M・1月に理事会投票"), tag: bad("High", "高") }, { title: t("Water pump failure", "給水ポンプの故障"), sub: t("Spare bearing ordered", "予備ベアリング発注済"), tag: warn("Medium", "中") }, { title: t("Late dues rising before Christmas", "年末前の滞納増加"), sub: t("Payment plans offered early", "分割払いを早めに提案"), tag: warn("Medium", "中") }] },
];

export const ROLE_NOTE: Record<Role, T> = {
  resident: t("Everything a homeowner needs, in one app (and on Messenger and Viber).", "住民に必要なすべてを1つのアプリで(Messenger・Viberでも)。"),
  board: t("The HOA board sees every peso, every vote and every vendor.", "理事会はすべてのお金・投票・業者を確認できます。"),
  manager: t("Anabuki's site team runs the village from one screen.", "穴吹の現場チームが1画面でビレッジを運営。"),
  guard: t("Big buttons for the gate, rounds and parcels.", "門・巡回・荷物のための大きなボタン。"),
  hq: t("Osaka sees the same live numbers, in Japanese.", "大阪本社も同じライブ数値を日本語で。"),
};
