/* Takoyama Contact Owner — business settings.
   Everything the company may change lives here. Only verified, approved
   details belong in this file: entries with name or link set to null show as
   "to be announced" and are never invented. */
const CONFIG = {
  brand: "Takoyama Plant Science",
  /* Central WhatsApp Business channel for all enquiries (country code, no +). */
  whatsapp: "919910388375",
  email: "takoyamaplantsciencejapan@gmail.com",

  /* Supabase project for secure enquiry storage. Leave empty to run in
     WhatsApp-only mode. The anon key is public by design; table access is
     locked down by the row-level security rules in supabase/schema.sql. */
  supabase: { url: "https://ilugfybscmaeuuoptsql.supabase.co", anonKey: "sb_publishable_NYcoBTnBR4bwq6MUQaJY9w_vsTL2b_b" },

  hq: {
    name: "Head office, Delhi",
    address: "H. No. 255, near Meetha Kua, Gas Godown, Bhalswa Jahangir Village, Jahangirpuri, Delhi 110033",
    map: "https://www.google.com/maps/search/?api=1&query=Bhalswa+Jahangir+Village+Jahangirpuri+Delhi+110033",
  },

  /* Regional offices. Add one per verified office:
     { name, states: ["Punjab", ...], pins: ["14", "15"], address, contact, hours, whatsapp, map } */
  offices: [],

  /* Leadership and team directory. Only show names the company has approved.
     showTeamDirectory: false hides these cards on the website until the owner decides
     to show staff names and positions. The Director's profile stays visible, by title only (he asked not to show his name). */
  showTeamDirectory: false,
  leaders: [
    { role: "Director", name: "Director (निदेशक)", note: "Business proposals, partnerships and strategic enquiries" },
    { role: "CEO / Managing Director", name: null },
    { role: "Business Head", name: null },
    { role: "Dealer & Distribution Head", name: null },
    { role: "Regional Managers", name: null },
    { role: "Customer Relations Team", name: null },
  ],

  /* Opt-in WhatsApp communities. Set link to the real invite link once created;
     until then visitors can ask to join and the team adds them with consent. */
  /* Takoyama Select offers. Only "live" offers are real offers; a live offer must be
     approved by the owner first (and, when connected, recorded in the offers table).
     "preview" shows a proposal clearly labelled "awaiting company approval".
     "draft" is never shown. who: limit to farmer / dealer / dist / inst.
     Benefits below are advisory or digital, with low marginal cost. Never add a
     discount or cashback here without the owner's approval and a cost estimate. */
  /* Festive season layer: snow (visitors can switch it off) and a next-season booking banner.
     It shows no price or discount itself; festive offers appear only when approved in the dashboard (Takoyama Select offers). */
  festive: { enabled: true, from: "2026-12-15", to: "2027-01-10", snow: true },

  offers: [
    { id: "knowledge", status: "preview", name: "Product knowledge privilege", line: "Specification sheets and crop-planning information for the varieties in your list.", terms: "Digital material approved by the company.", who: null },
    { id: "review", status: "preview", name: "Curated order review", line: "The product team reviews your list and suggests suitable alternatives from the range.", terms: "Advisory only. No agronomic guarantee.", who: null },
    { id: "priority", status: "preview", name: "Priority enquiry handling", line: "Your list is routed to a designated team member for follow-up.", terms: "Subject to the team's actual capacity.", who: ["dealer", "dist", "inst"] },
    { id: "dealer-pack", status: "preview", name: "Dealer assortment support", line: "Help planning a balanced assortment across crop families for your shop.", terms: "For registered dealers and retailers.", who: ["dealer"] },
    { id: "consolidated", status: "preview", name: "Consolidated bulk quotation", line: "One structured quotation for all varieties in your list.", terms: "Quotation after availability is verified.", who: ["dist", "inst"] },
  ],

  /* Shown only when enabled by the owner. Items must be benefits the company can honour. */
  advancePrivileges: {
    enabled: false,
    items: ["Digital order documentation and tracking", "Priority coordination, subject to team capacity", "Approved seasonal product information"],
    terms: "For eligible orders where an advance payment has been approved by the company.",
  },

  /* Team picks shown in the cart: { id: "<variety id from data.js>", reason: "Why the team recommends it" }.
     Leave empty until the product team chooses them. */
  panelPicks: [],

  communities: [
    { id: "farmers", name: "Farmer information community", line: "Seasonal sowing advice and variety news", link: null },
    { id: "products", name: "Product updates", line: "New varieties and availability", link: null },
    { id: "dealers", name: "Dealer & distributor network", line: "Trade updates for business partners", link: null },
    { id: "regional", name: "Regional farmer communities", line: "Updates in your language for your region", link: null },
  ],
};
