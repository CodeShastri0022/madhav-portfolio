/* Takoyama Contact Owner — business settings.
   Everything the company may change lives here. Only verified, approved
   details belong in this file: entries with name or link set to null show as
   "to be announced" and are never invented. */
const CONFIG = {
  brand: "Takoyama Plant Science",
  /* Central WhatsApp Business channel for all enquiries (country code, no +). */
  whatsapp: "919910388375",
  email: "takoyamaplantsciencejapan@gmail.com",

  /* Website address. publicUrl is today's GitHub Pages address. When the company buys a
     domain, put it in customDomain (for example "www.example.in", no https://) and follow
     docs/CUSTOM-DOMAIN.md. Nothing changes until it is set. */
  site: {
    publicUrl: "https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/",
    customDomain: null,
  },

  /* Company Instagram handle without @ (for example "takoyamaplantscience"). null hides it.
     Link the bio to the site with ?src=instagram so enquiries show where they came from. */
  instagram: null,
  /* Company Facebook page name (the part after facebook.com/). null hides the footer link. */
  facebook: null,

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

  /* Leadership and team directory. Only show names the company has approved.
     showTeamDirectory: false hides these cards on the website until the owner decides
     to show staff names and positions. Mr. Sharma's own profile stays visible. */
  showTeamDirectory: false,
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
  /* Takoyama Select offers. Only "live" offers are real offers; a live offer must be
     approved by the owner first (and, when connected, recorded in the offers table).
     "preview" shows a proposal clearly labelled "awaiting company approval".
     "draft" is never shown. who: limit to farmer / dealer / dist / inst.
     Benefits below are advisory or digital, with low marginal cost. Never add a
     discount or cashback here without the owner's approval and a cost estimate. */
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

  /* Pan-India reach plan shown in the dashboard (Reach plan). All amounts are planning
     ESTIMATES in rupees, not quotes or commitments. The owner edits them freely.
     Cost references were checked on public price pages on 19 Dec 2026; check again before spending. */
  growth: {
    largeFarmerAcres: 25, /* used only to count "large farmers" in the dashboard; owner may change */
    stages: [
      { name: "Foundation", when: "Now – January 2027", budget: [0, 5000], per: "one-time",
        goal: "Switch on the systems the website already has, without spending on ads.",
        zones: [],
        steps: ["Create the Supabase project and run the four SQL files; add staff logins with roles.",
          "Open a Razorpay account in test mode (no setup fee) and complete KYC; keep payments in sandbox.",
          "Keep the central WhatsApp Business number as the single contact; save the message templates below as quick replies.",
          "Set up the company Instagram profile and put the website link with ?src=instagram in the bio.",
          "Buy a domain when ready and follow docs/CUSTOM-DOMAIN.md."],
        gate: "Dashboard connected, owner MFA on, test payment passes in sandbox." },
      { name: "North India pilot", when: "Months 1 – 3", budget: [20000, 40000], per: "per month",
        goal: "Test paid reach and the dealer route in Punjab, Haryana, western Uttar Pradesh and Rajasthan.",
        zones: ["north"],
        steps: ["Run Click-to-WhatsApp ads from the 3 – 4 best reels, in Hindi and Punjabi, to growers in chosen districts.",
          "Plan for roughly ₹150 – ₹500 per lead (published Meta India ranges); measure your own cost per verified lead.",
          "Call every lead within 24 hours, add them to Contacts with consent, and let a second person verify.",
          "Visit dealers in two mandi towns; send quotations from the dashboard."],
        gate: "At least 20 verified dealers or large growers and 5 quotations issued, with a known cost per verified lead." },
      { name: "Saurashtra and the Bengaluru belt", when: "Months 3 – 6", budget: [30000, 60000], per: "per month",
        goal: "Repeat what worked in the pilot in Gujarat (Saurashtra) and around Bengaluru (Kolar, Chikkaballapur, Bengaluru Rural).",
        zones: ["central_west", "south"],
        steps: ["Gujarati and Kannada creatives and captions (the website already speaks both).",
          "Offer the no-cost Dealer assortment support through Takoyama Select once the owner approves it.",
          "Add each verified regional office to config.js so enquiries route to it."],
        gate: "Cost per verified lead at or below the pilot, and repeat orders from at least 3 dealers." },
      { name: "North East trial clusters", when: "Months 6 – 9", budget: [10000, 25000], per: "per month, plus trial seed the owner approves",
        goal: "Test which varieties suit North East conditions before promoting them there.",
        zones: ["north_east"],
        steps: ["Partner with FPOs, Krishi Vigyan Kendras and state horticulture programmes for demonstration plots.",
          "Record plot results with dates and photos; publish nothing about suitability until results are in.",
          "Use Assamese and Bengali material; keep paid ads small until trials report."],
        gate: "Trial results reviewed by the product team and the owner." },
      { name: "Large-farmer network and sponsored reach", when: "Months 6 – 12", budget: [50000, 150000], per: "per month, only after stages 1 – 2 prove cost per lead",
        goal: "Reach big growers through people and channels they already trust.",
        zones: ["north", "central_west", "south", "north_east"],
        steps: ["Build lookalike audiences only from verified contacts who agreed to it, after the privacy notice says so.",
          "Sponsored posts with agri creators (marked as paid partnerships) and stalls at Kisan melas; rates on quote.",
          "Dealer referral benefit through Takoyama Select, inside the company liability cap.",
          "Monthly review: spend, verified leads, quotations, confirmed orders, by zone."],
        gate: "Each channel kept only while its cost per confirmed order is acceptable to the owner." },
    ],
    costs: [
      { item: "Facebook / Instagram ads (Meta), India", rate: "About ₹50 – ₹300 per 1,000 views; about ₹150 – ₹950 per lead depending on audience", source: "Published 2026 India benchmarks, checked 19 Dec 2026" },
      { item: "Instagram Reels placement", rate: "Median about ₹51 per 1,000 views", source: "Digital Scholar India report, Dec 2026" },
      { item: "WhatsApp Business app", rate: "Free", source: "Meta" },
      { item: "WhatsApp Business Platform (API)", rate: "₹0.8631 per marketing message, ₹0.115 per utility message, + 18% GST; 1,000 free service replies per number per month; provider fee extra", source: "Meta India rate card from 1 Oct 2026, checked 19 Dec 2026" },
      { item: "Razorpay payment gateway", rate: "2% per successful payment + 18% GST on the fee (2.36%); ₹0 setup and yearly fee", source: "razorpay.com/pricing, checked 19 Dec 2026" },
      { item: "Bank transfer (NEFT / RTGS / IMPS)", rate: "No gateway fee; the bank's own charges apply", source: "Bank" },
      { item: "Website hosting (GitHub Pages) and HTTPS", rate: "Free; domain at the registrar's yearly price", source: "GitHub" },
      { item: "Supabase database", rate: "Free plan to start; no point-in-time recovery, so keep a daily backup", source: "Supabase" },
    ],
    templates: [
      { name: "Dealer / distributor", note: "First message to a dealer who agreed to be contacted.",
        text: "Namaste! This is the team at {brand}.\n\nWe supply vegetable seed varieties to dealers and distributors across India. You can see the full range, specifications and pack options here: {site}\n\nIf you would like to stock our varieties, reply with your shop name, town and the crops your customers grow. Our team will share a dealer assortment and a quotation.\n\nWhatsApp: {whatsapp}\nEmail: {email}" },
      { name: "Large grower", note: "For growers who asked about bulk or on-demand supply.",
        text: "Namaste! Thank you for your interest in {brand}.\n\nYou can make a requirement list of the varieties you need (quantity and pack) on our website: {site}\n\nOur team checks availability, sends a quotation and helps you plan the order. Reply here with your crop, area and sowing month and we will call you.\n\nWhatsApp: {whatsapp}" },
      { name: "How payment works", note: "Explain the process before any money is asked for.",
        text: "How ordering and payment work at {brand}:\n\n1. You share your requirement list.\n2. Our team checks availability and sends a written quotation.\n3. Management approves the quotation.\n4. If an advance is needed, you receive a secure payment link from our official number. You can pay by UPI, card or net banking on the payment provider's page, or by bank transfer.\n5. You get an order confirmation and tracking.\n\nWe never ask for your UPI PIN, OTP or card details on WhatsApp or by phone." },
      { name: "Payment link (after approval)", note: "Send ONLY a link copied from the dashboard after the owner approves the payment request. Never type an amount by hand.",
        text: "Your quotation from {brand} is approved.\n\nPlease use this secure link to pay the approved advance: [paste the link from the dashboard here]\n\nThe page shows the amount, reference and due date. If anything looks different from your quotation, do not pay and call us at {whatsapp}." },
      { name: "Follow-up", note: "Polite reminder a few days after an enquiry.",
        text: "Namaste! Following up on your enquiry with {brand}. Do you still need the varieties you asked about? Reply with any change in quantity or timing and we will update your quotation. Catalogue: {site}" },
      { name: "Instagram reply", note: "Reply to comments or DMs that ask for price or availability.",
        text: "Thank you for asking! Prices depend on variety, pack and quantity, so our team sends a quotation. Please message us on WhatsApp {whatsapp} or make a requirement list here: {site}?src=instagram" },
    ],
  },

  communities: [
    { id: "farmers", name: "Farmer information community", line: "Seasonal sowing advice and variety news", link: null },
    { id: "products", name: "Product updates", line: "New varieties and availability", link: null },
    { id: "dealers", name: "Dealer & distributor network", line: "Trade updates for business partners", link: null },
    { id: "regional", name: "Regional farmer communities", line: "Updates in your language for your region", link: null },
  ],
};
