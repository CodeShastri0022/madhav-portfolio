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
  supabase: { url: "", anonKey: "" },

  hq: {
    name: "Head office, Delhi",
    address: "H. No. 255, near Meetha Kua, Gas Godown, Bhalswa Jahangir Village, Jahangirpuri, Delhi 110033",
    map: "https://www.google.com/maps/search/?api=1&query=Bhalswa+Jahangir+Village+Jahangirpuri+Delhi+110033",
  },

  /* Regional offices. Add one per verified office:
     { name, states: ["Punjab", ...], pins: ["14", "15"], address, contact, hours, whatsapp, map } */
  offices: [],

  /* Leadership and team directory. Only show names the company has approved. */
  leaders: [
    { role: "Director", name: "Shri Mahesh Chandra Sharma", note: "Business proposals, partnerships and strategic enquiries" },
    { role: "CEO / Managing Director", name: null },
    { role: "Business Head", name: null },
    { role: "Dealer & Distribution Head", name: null },
    { role: "Regional Managers", name: null },
    { role: "Customer Relations Team", name: null },
  ],

  /* Opt-in WhatsApp communities. Set link to the real invite link once created;
     until then visitors can ask to join and the team adds them with consent. */
  communities: [
    { id: "farmers", name: "Farmer information community", line: "Seasonal sowing advice and variety news", link: null },
    { id: "products", name: "Product updates", line: "New varieties and availability", link: null },
    { id: "dealers", name: "Dealer & distributor network", line: "Trade updates for business partners", link: null },
    { id: "regional", name: "Regional farmer communities", line: "Updates in your language for your region", link: null },
  ],
};
