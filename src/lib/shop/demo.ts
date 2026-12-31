import type {
  NonBillable, ShopMember } from "@/lib/shop/api";
import type {
  NonBillable,
  Company,
  Job,
  PartsOrder,
  PartsStatus,
  PaymentDetail,
  PaymentType,
  PmPlan,
  PurchaseOrder,
  ShopDecision,
  ShopSettings,
} from "@/lib/shop/types";

const FLAG = "service-desk-demo";
const DATA = "service-desk-demo-data";
const DEMO_VERSION = 7;

export const DEMO_ACTORS: ShopMember[] = [
  { userId: "demo-admin", name: "Avery Admin", email: "admin@demoshop.example", role: "owner", shortCode: "AA" },
  { userId: "demo-dispatch", name: "Dana Desk", email: "desk@demoshop.example", role: "dispatcher", shortCode: "DD" },
  { userId: "demo-tech", name: "Terry Tech", email: "tech@demoshop.example", role: "tech", shortCode: "TT" },
];

export type DemoBoard = {
  settings: ShopSettings;
  jobs: Job[];
  purchaseOrders: PurchaseOrder[];
  companies: Company[];
  partsOrders: PartsOrder[];
  decisions: ShopDecision[];
  nonBillable: NonBillable[];
  members: ShopMember[];
  inviteCode: string;
};

type Place = {
  name: string;
  contact: string;
  street: string;
  state: string;
  zip: string;
  truck: [string, string, string];
};

const PLACES: Place[] = [
  { name: "Harbor Lift", contact: "Alex Rivera", street: "10 Industrial Way", state: "RI", zip: "02865", truck: ["Toyota", "8FGCU25", "82345"] },
  { name: "North Yard Supply", contact: "Sam Cole", street: "44 Mill Street", state: "RI", zip: "02886", truck: ["Hyster", "H50XT", "H4412"] },
  { name: "Bay State Cold Storage", contact: "Jamie Ortiz", street: "8 Wharf Lane", state: "RI", zip: "02903", truck: ["Crown", "FC 5200", "C1902"] },
  { name: "Providence Paper", contact: "Riley Chen", street: "220 Allens Avenue", state: "RI", zip: "02905", truck: ["Yale", "GLP050", "Y3301"] },
  { name: "Blackstone Lumber", contact: "Morgan Hale", street: "15 Canal Street", state: "RI", zip: "02908", truck: ["Raymond", "7400", "R8821"] },
  { name: "Narragansett Bottling", contact: "Casey Brooks", street: "90 Water Street", state: "RI", zip: "02840", truck: ["Caterpillar", "2C5000", "CAT77"] },
  { name: "Warwick Freight", contact: "Jordan Blake", street: "3 Airport Road", state: "RI", zip: "02886", truck: ["Mitsubishi", "FGC25N", "M5520"] },
  { name: "Cranston Metals", contact: "Avery Kim", street: "71 Reservoir Avenue", state: "RI", zip: "02910", truck: ["Clark", "C25L", "CL119"] },
  { name: "East Providence Glass", contact: "Drew Patel", street: "400 Warren Avenue", state: "RI", zip: "02914", truck: ["Komatsu", "FG25", "K9088"] },
  { name: "Pawtucket Mills", contact: "Quinn Adams", street: "12 Exchange Street", state: "RI", zip: "02860", truck: ["Nissan", "PF50", "N2214"] },
  { name: "Fall River Seafood", contact: "Logan Price", street: "50 Davol Street", state: "MA", zip: "02720", truck: ["Toyota", "8FBE18", "T6610"] },
  { name: "New Bedford Ice", contact: "Parker Diaz", street: "18 Union Street", state: "MA", zip: "02740", truck: ["Hyster", "E50XN", "H2209"] },
  { name: "Attleboro Tools", contact: "Reese Nguyen", street: "9 County Street", state: "MA", zip: "02703", truck: ["Crown", "PE 4500", "C4410"] },
  { name: "Taunton Warehouse", contact: "Skyler Moss", street: "200 Broadway", state: "MA", zip: "02780", truck: ["Yale", "ERC050", "Y7742"] },
  { name: "Seekonk Distribution", contact: "Emery Walsh", street: "60 Highland Avenue", state: "MA", zip: "02771", truck: ["Raymond", "4150", "R1033"] },
  { name: "Hartford Paper", contact: "Rowan Ellis", street: "100 Windsor Street", state: "CT", zip: "06120", truck: ["Caterpillar", "EC25N", "CAT12"] },
  { name: "New Haven Cold", contact: "Blake Foster", street: "30 Water Street", state: "CT", zip: "06511", truck: ["Mitsubishi", "FB20", "M7781"] },
  { name: "Stamford Logistics", contact: "Cameron Shaw", street: "5 Harbor Drive", state: "CT", zip: "06902", truck: ["Clark", "GTS25", "CL550"] },
  { name: "Boston Fish Pier", contact: "Hayden Cruz", street: "212 Northern Avenue", state: "MA", zip: "02210", truck: ["Komatsu", "FB15", "K3340"] },
  { name: "Worcester Grocers", contact: "Finley Grant", street: "80 Grafton Street", state: "MA", zip: "01604", truck: ["Nissan", "TX40", "N9091"] },
];

const PARTS_STATUS: PartsStatus[] = ["not_ordered", "ordered", "in_store", "picked_up"];
const PAYMENT_TYPE: PaymentType[] = ["cash", "cc", "check"];
const PAYMENT_DETAIL: PaymentDetail[] = ["cod", "prepaid", "net30"];
const PM_PLAN: PmPlan[] = ["lpg", "electric", "pallet"];

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function phone(index: number): string {
  return `401-555-${String(100 + index).padStart(4, "0")}`;
}

export function demoSeed(): DemoBoard {
  const created = daysAgo(30);
  const companies: Company[] = PLACES.map((place, index) => ({
    id: `demo-co-${index + 1}`,
    name: place.name,
    phone: phone(index),
    email: `office@${place.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.example`,
    street: place.street,
    state: place.state,
    zip: place.zip,
    contactName: place.contact,
    contactPhone: phone(index + 40),
    createdAt: created,
  }));

  const jobs: Job[] = companies.map((company, index) => {
    const place = PLACES[index];
    const kind = index % 5;
    const pm = kind === 4;
    const completed = kind === 0 || kind === 4;
    const started = kind !== 1;
    const when = daysAgo(index + 1);
    const [make, model, serial] = place.truck;
    return {
      id: `demo-job-${index + 1}`,
      number: 1001 + index,
      creatorInitials: "DD",
      customerName: company.contactName,
      company: company.name,
      phone: company.phone,
      email: company.email,
      street: company.street,
      state: company.state,
      zip: company.zip,
      contactPhone: company.contactPhone,
      truckMake: make,
      truckModel: model,
      truckSerial: serial,
      truckSubId: "",
      truckMast: index % 2 === 0 ? "3-stage" : "2-stage",
      truckEngineMake: make,
      truckEngineSize: pm && PM_PLAN[index % 3] === "electric" ? "36V" : "LPG",
      orderType: pm ? "pm" : "repair",
      pmPlan: pm ? PM_PLAN[index % 3] : null,
      pmChecks: {},
      description: pm ? "Planned maintenance." : "Repair the truck and return it to service.",
      workNotes: started
        ? "Checked the truck on site, wrote up the work, and left the notes for the next visit."
        : "",
      status: completed ? "completed" : started ? "pending" : "new",
      createdAt: when,
      startedAt: started ? when : null,
      completedAt: completed ? when : null,
      labor: started
        ? [{
            id: `demo-labor-${index + 1}`,
            description: pm ? "Planned maintenance on site." : index % 7 === 0 ? "Warranty repair on the mast." : index % 6 === 0 ? "After-hours call-out." : "Diagnosed and repaired the truck.",
            hours: index === 2 ? 3 : 1 + (index % 3),
            rate: index % 6 === 0 ? 200 : 135,
            warranty: index % 7 === 0,
            afterHours: index % 6 === 0,
            addedBy: DEMO_ACTORS[index % DEMO_ACTORS.length].shortCode,
            addedAt: index === 2 ? new Date().toISOString() : when,
          }]
        : [],
      parts: started && !pm
        ? [{ id: `demo-part-${index + 1}`, partNumber: `P-${100 + index}`, description: "Service part", qty: 1, price: 24 + index, addedBy: "DM" }]
        : [],
      taxPercent: 7,
      signature: completed ? "demo" : null,
      signerName: completed ? company.contactName : "",
      signedAt: completed ? when : null,
      qbSentAt: null,
      qbSentHash: null,
      paidAt: null,
      assignedUserId: DEMO_ACTORS[index % DEMO_ACTORS.length].userId,
      assignedName: DEMO_ACTORS[index % DEMO_ACTORS.length].name,
      linkedBy: "DD",
    };
  });

  const partsOrders: PartsOrder[] = companies.map((company, index) => {
    const cost = 12 + index;
    const markup = [10, 15, 20, 30][index % 4];
    const when = daysAgo(index % 14);
    return {
      id: `demo-parts-${index + 1}`,
      number: 500 + index,
      companyName: company.name,
      phone: company.phone,
      email: company.email,
      street: company.street,
      state: company.state,
      zip: company.zip,
      contactName: company.contactName,
      contactPhone: company.contactPhone,
      truckMake: PLACES[index].truck[0],
      truckModel: PLACES[index].truck[1],
      truckSerial: PLACES[index].truck[2],
      truckSubId: "",
      truckMast: "",
      truckEngineMake: "",
      truckEngineSize: "",
      lines: [{
        id: `demo-pline-${index + 1}`,
        partNumber: `FIL-${80 + index}`,
        description: index % 2 === 0 ? "Hydraulic filter" : "Chain kit",
        qty: 1 + (index % 3),
        price: Math.round(cost * (1 + markup / 100)),
        cost,
        markup,
        supplier: ["TVH", "LiftParts", "Local counter", "Dealer"][index % 4],
      }],
      paymentType: PAYMENT_TYPE[index % 3],
      paymentDetail: PAYMENT_DETAIL[index % 3],
      status: PARTS_STATUS[index % 4],
      creatorInitials: "DD",
      createdAt: when,
      qbSentAt: null,
      qbSentHash: null,
      paidAt: null,
      log: [{ id: `demo-plog-${index + 1}`, person: "Demo", initials: "DM", action: "Created", at: when }],
    };
  });

  const purchaseOrders: PurchaseOrder[] = companies.map((company, index) => {
    const cost = 20 + index;
    const markup = [10, 15, 20, 30][index % 4];
    const when = daysAgo(index % 10);
    return {
      id: `demo-po-${index + 1}`,
      number: 1050 + index,
      creatorInitials: "DD",
      description: `Parts for ${company.name}`,
      price: Math.round(cost * (1 + markup / 100)),
      cost,
      markup,
      status: index % 4 === 0 ? "closed" : "open",
      jobId: jobs[index].id,
      createdAt: when,
      log: [{ id: `demo-polog-${index + 1}`, person: "Demo", initials: "DM", action: "Created", at: when }],
    };
  });

  const decisions: ShopDecision[] = [0, 1].map((index) => ({
    id: `demo-decision-${index + 1}`,
    userId: "demo-admin",
    person: "Demo",
    docKind: "job",
    docId: jobs[index].id,
    docLabel: `Invoice ${jobs[index].number}`,
    place: "Work notes",
    summary: "The phone copy and the shop copy of the notes do not match.",
    phoneText: "Tightened the fitting and the leak stopped.",
    shopText: "Replaced the fitting and rechecked the lift.",
    status: "open",
    allowPhone: true,
    opId: `demo-op-${index + 1}`,
  }));


  const today = new Date().toISOString().slice(0, 10);
  const yesterday = daysAgo(1).slice(0, 10);
  const nonBillable: NonBillable[] = [
    { id: "demo-nb-1", userId: "demo-tech", day: today, hours: 2, description: "Shop cleanup and parts organization.", createdAt: new Date().toISOString() },
    { id: "demo-nb-2", userId: "demo-admin", day: today, hours: 1.5, description: "Customer calls and scheduling.", createdAt: new Date().toISOString() },
    { id: "demo-nb-3", userId: "demo-tech", day: yesterday, hours: 3, description: "Training on new diagnostic equipment.", createdAt: daysAgo(1) },
    { id: "demo-nb-4", userId: "demo-dispatch", day: yesterday, hours: 1, description: "Inventory count.", createdAt: daysAgo(1) },
  ];

  return {
    settings: {
      shopName: "Demo Shop",
      shopPhone: "401-555-0100",
      shopEmail: "desk@demoshop.example",
      laborRate: 135,
      afterHoursRate: 200,
      taxPercent: 7,
      nextNumber: 1021,
      nextPo: 1070,
      docPrefix: "DM",
    },
    jobs,
    purchaseOrders,
    companies,
    partsOrders,
    decisions,
    nonBillable,
    members: DEMO_ACTORS,
    inviteCode: "DEMO01",
  };
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const ACTOR = "service-desk-demo-actor";

export function demoActor(): ShopMember {
  const id = storage()?.getItem(ACTOR);
  return DEMO_ACTORS.find((person) => person.userId === id) ?? DEMO_ACTORS[0];
}

export function setDemoActor(userId: string): void {
  const person = DEMO_ACTORS.find((item) => item.userId === userId);
  if (!person || person.userId === demoActor().userId) return;
  storage()?.setItem(ACTOR, person.userId);
  window.location.assign("/");
}

export function isDemo(): boolean {
  return storage()?.getItem(FLAG) === "1";
}

export function readDemo(): DemoBoard {
  const raw = storage()?.getItem(DATA);
  if (!raw) return demoSeed();
  try {
    const parsed = JSON.parse(raw) as { version?: number; board?: DemoBoard };
    if (parsed?.version !== DEMO_VERSION || !parsed.board?.settings || !Array.isArray(parsed.board.jobs)) return demoSeed();
    return parsed.board;
  } catch {
    return demoSeed();
  }
}

export function writeDemo(board: DemoBoard): void {
  storage()?.setItem(DATA, JSON.stringify({ version: DEMO_VERSION, board }));
}

export function enterDemo(): void {
  const box = storage();
  if (!box) return;
  box.setItem(FLAG, "1");
  if (!box.getItem(DATA)) box.setItem(DATA, JSON.stringify({ version: DEMO_VERSION, board: demoSeed() }));
  if (window.location.pathname === "/") window.location.reload();
  else window.location.assign("/");
}

export function leaveDemo(): void {
  storage()?.removeItem(FLAG);
  if (window.location.pathname === "/") window.location.reload();
  else window.location.assign("/");
}
