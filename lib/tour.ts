// Content for the in-app tutorial: welcome cards per role, and spotlight tips per screen.
// Keep each card to one idea and two short sentences. People skim on a phone.

export type Card = { icon: string; t: string; b: string };
export type Step = { s: string; t: string; b: string };

const nav = (href: string) => `.tabbar a[href="${href}"], .side a[href="${href}"]`;
const more = `.tabbar button[aria-controls="more-sheet"]`;

const MANAGER: Card[] = [
  { icon: "👋", t: "Welcome to the building admin view", b: "This is where the building is run day to day. Three things to know." },
  { icon: "☀️", t: "1. Start on Today", b: "Four tiles at the top: your to-do list, open repairs, resident concerns for management, and tax and permit deadlines. Then one list, most urgent first. When a row says Clear, you're done." },
  { icon: "💬", t: "2. Concerns and deadlines come to you", b: "Ask AI sends residents' concerns to management, a committee or the board, with a reply date. BIR, SSS, PhilHealth, Pag-IBIG and permit deadlines show up before they're late." },
  { icon: "😊", t: "3. AI drafts, you approve", b: "Tap the smiling face to ask anything, like “What's overdue?”. Tickets, replies and announcements are drafted for you. Nothing goes to residents until you approve it." },
];

export const CARDS: Record<string, Card[]> = {
  OWNER: [
    { icon: "👋", t: "Welcome po to Skyland Plaza!", b: "Your building, in one simple app. Here are the only three things you need to know." },
    { icon: "😊", t: "1. Just ask", b: "Tap the smiling face (top right) or “Ask AI”. Type or speak, in English or Taglish: “What's my balance?”, “May tulo sa CR”, “Guest pass for Saturday”. It does it for you." },
    { icon: "🏠", t: "2. Home has the basics", b: "What you owe and four big buttons: report a problem, pay dues, guest pass, book an amenity." },
    { icon: "☰", t: "3. Everything else is under More", b: "Voting, events, house rules, moving, pets and more. Type a word in “Find a page” to jump there. In an emergency, tap the red SOS." },
  ],
  BOARD: [
    { icon: "👋", t: "Welcome to the board view", b: "See how Skyland is run, live, without chasing reports. Three things to know." },
    { icon: "📋", t: "1. Home tells you what needs you", b: "Resident happiness first, then a short AI briefing: signatures waiting, escalations and red flags. Everything else is folded under More detail." },
    { icon: "✍️", t: "2. Approvals in one tap", b: "Spending above the limit waits for your sign-off, with the quotes compared side by side." },
    { icon: "😊", t: "3. Ask AI anything", b: "“Give me today's summary”, “Who is behind on dues?”, “Can we post the delinquent list?”. Real numbers from the building, and the law behind each answer." },
  ],
  MANAGER,
  ADMIN: [
    ...MANAGER.slice(0, 3),
    { icon: "👥", t: "Users, data and privacy", b: "Add owners and tenants, import data from spreadsheets, and handle privacy requests under Records." },
  ],
  INVESTOR: [
    { icon: "👋", t: "Welcome po!", b: "This is a read-only investor view of Building Mgt AI, using live sample data from Skyland Plaza." },
    { icon: "📈", t: "The business on one page", b: "Our unit economics per building, the path to 30 buildings, and the results residents feel." },
    { icon: "🔒", t: "Look around freely", b: "Nothing here can change data. To see the app from a resident's or manager's seat, sign out and tap another demo login." },
  ],
  LANDLORD: [
    { icon: "👋", t: "Welcome po, building owner!", b: "This is your whole building on one page: occupancy, income, spending, asset health and how happy residents are." },
    { icon: "💰", t: "Income and spending", b: "Dues collected against operating costs each month, so you see the surplus without waiting for a report." },
    { icon: "🔧", t: "Assets and capex", b: "Equipment nearing the end of its life, with estimated replacement costs, so big bills are never a surprise." },
  ],
  CLIENT: [
    { icon: "🌿", t: "Welcome po!", b: "This is a sustainability demo built for you, with sample data. It shows how our AI cuts power and water use and cost." },
    { icon: "⚡", t: "Watch a day go by", b: "The live flow shows sun, battery and grid hour by hour. Flip any AI action to see the savings change." },
    { icon: "💚", t: "People first", b: "Savings are the proof. The goal is cooler, happier homes and workplaces, with friendly nudges and Green Points." },
  ],
  CLIENT_BCDA: [
    { icon: "🏛️", t: "Welcome po!", b: "This is a building management demo for the NGAC Government Building, with sample data. It tracks what BCDA reports on: uptime, cost, compliance and the COA trail." },
    { icon: "🧊", t: "Tap the building", b: "Switch lenses for uptime, energy, assets, leases and safety. Tap any bay to see what is happening there." },
    { icon: "📑", t: "Audit-ready by default", b: "Every purchase keeps its RA 12009 steps, and the COA audit pack downloads in one tap." },
  ],
  GUARD: [
    { icon: "👋", t: "Welcome to the front desk", b: "This is your guard station. The big buttons at the bottom are all you need." },
    { icon: "📷", t: "Check every guest", b: "Scan the guest's QR or type the 6-letter code. Make sure their face matches the photo on the pass." },
    { icon: "🚶", t: "Guard rounds", b: "Scan each checkpoint on your round. Note anything wrong, and add a photo if you can." },
    { icon: "🚨", t: "SOS comes first", b: "When a resident presses SOS, a red bar appears on every screen. Tap it and respond right away." },
  ],
};

export const DEMO_CARD: Card = { icon: "🔁", t: "This is a demo: try every side", b: "At the very top of every screen there's a switch: 🏠 Owner | ⭐ Board | 🛠️ Admin. Tap it anytime to see the app as a unit owner, the board or the building admin. One tap, no password." };

export const TIPS: Record<string, Step[]> = {
  "/green/map": [
    { s: ".cm-modes", t: "Pick a layer", b: "Buildings shows each building's type. Energy now and Water colour every building by use, with glowing flows. Rankings lists the biggest users and biggest savers. Solar, Carbon and Alerts do what they say." },
    { s: ".cm-tools .cm-cta", t: "Present", b: "One tap starts a 90-second narrated story for clients, in full screen. Press → to skip ahead, Esc to stop." },
    { s: ".cm-looks", t: "Map look", b: "Google 3D shows real photo buildings. Satellite and Map are free fallbacks." },
    { s: ".cm-fresh", t: "Where the data comes from", b: "Tap to see how meters, photos and bills reach the map every 15 minutes, and how the data is checked." },
    { s: ".cm-time", t: "Time of day", b: "Play the day or drag to an hour. Energy changes with the hour: offices by day, homes at night." },
    { s: ".cm-kpis", t: "Live totals", b: "Power, solar, water, CO₂ and a live counter of AI savings so far today. All sample numbers on a real map." },
    { s: ".cm-alerts", t: "What the AI caught", b: "Tap an alert to fly to it and read what the AI did about it." },
  ],
  "/home": [
    { s: ".demo-switch", t: "Switch views anytime", b: "This is a demo. Tap Board or Admin to see the other sides, and Owner to come back." },
    { s: ".ask-fab", t: "Your AI helper", b: "Tap the smiling face anytime, on any page. Ask, or tell it what you need done." },
    { s: ".status-card", t: "Your dues at a glance", b: "How much is due and when. Tap Pay now to settle and get your receipt." },
    { s: "nav.actions", t: "The four basics", b: "Report a problem, pay dues, make a guest pass, book an amenity." },
    { s: `${more}, .side .navsearch`, t: "Everything else", b: "Voting, events, house rules and more. Type a word to find any page." },
    { s: `.mtop .sos-btn, ${nav("/sos")}`, t: "Emergency SOS", b: "For emergencies only. The guard and the manager are alerted right away." },
  ],
  "/today": [
    { s: ".demo-switch", t: "Switch views anytime", b: "This is a demo. Tap Owner or Board to see the other sides, and Admin to come back." },
    { s: ".admin-quick", t: "Your day in four tiles", b: "To-dos, open repairs, resident concerns for management, and tax and permit deadlines. Tap one to open it." },
    { s: '[data-tour="list"]', t: "Your list", b: "Most urgent first. Clear it from the top and you're done for the day." },
    { s: ".ask-fab", t: "Ask AI", b: "“What's overdue?”, “Who is behind on dues?”, “Draft a water interruption notice”. It answers from the building's data." },
  ],
  "/board": [
    { s: ".demo-switch", t: "Switch views anytime", b: "This is a demo. Tap Owner or Admin to see the other sides, and Board to come back." },
    { s: ".ask-fab", t: "Your AI helper", b: "Tap the smiling face anytime. Ask for today's summary, a number, or what the law says." },
    { s: ".brief-card", t: "What needs you", b: "The AI briefing: signatures waiting, escalations and red flags, most urgent first." },
    { s: nav("/procurement"), t: "Approvals", b: "Purchases waiting for your sign-off show a badge here." },
    { s: `${more}, .side .navsearch`, t: "Everything else", b: "Meetings, reports, voting and more. Type a word to find any page." },
  ],
  "/frontdesk": [
    { s: '[data-tour="check"]', t: "Check a guest", b: "Scan the QR or type the code. Match the guest's face with the photo on the pass, then check them in." },
    { s: '[data-tour="expected"]', t: "Expected visitors", b: "Everyone with a pass for today. Check them off as they arrive." },
    { s: nav("/rounds"), t: "Guard rounds", b: "Start your round here and scan each checkpoint." },
    { s: nav("/sos"), t: "SOS alerts", b: "Open emergencies. Respond to these first." },
  ],
};
