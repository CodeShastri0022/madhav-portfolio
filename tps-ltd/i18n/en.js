/* Whole-page translation: English source strings.
   How it works: every visible English sentence on the page is looked up here by its
   exact text. A language file (i18n/hi.js, i18n/ta.js, ...) gives the same ids in
   that language. Missing ids simply stay in English, so a language can be completed
   or corrected later without touching the page. Crop names are shown in both the
   chosen language and the company's English name, e.g. "गाजर (Carrot)". Variety names,
   numbers and specification values stay exactly as on the company's spec sheets. */
window.PG = window.PG || {};
PG.en = {
  // festive season
  fs1: "Festive season", fs2: "Plan next season early", fs3: "Book your next-season seed list now. Our team checks availability and sends one quotation.", fs4: "Plan my next-season order", fs5: "Benefits for early planners", fs6: "One consolidated quotation for your whole list", fs7: "Specification sheets for every documented variety", fs8: "Advice on WhatsApp", fs9: "Pay only through approved, secure links", fs10: "Prices, quantities and any festive offer are confirmed only in the company's written quotation.", fs11: "Festive offer", fs12: "Snow on", fs13: "Snow off", fs14: "Season's Greetings", fs15: "Eligible varieties", fs16: "Minimum", fs17: "per variety",
  // top bar, header
  tb1: "Hybrid and select vegetable seed for Indian growers and dealers",
  tb2: "WhatsApp Business: chat with the Takoyama team",
  h1: "Plant Science Japan Pvt. Ltd.",
  // hero
  hf1: "varieties in the catalogue", hf2: "crops across 7 families", hf3: "with full specification sheets",
  // families
  f_root: "Root crops", f_gourd: "Gourds & cucurbits", f_melon: "Melons", f_fruit: "Fruiting vegetables", f_cole: "Cole crops", f_onion: "Onion, leafy & herbs", f_pea: "Peas, beans & mustard",
  // company
  c1: "The company", c2: "Growing trust, harvesting success.",
  c3: "Takoyama Plant Science Japan Pvt. Ltd. provides high quality hybrid vegetable seeds designed to support farmers with better germination, healthy crop growth and improved productivity.",
  c4: "Our focus is on quality, research-driven varieties and farmer satisfaction. We believe in delivering trusted products that help growers achieve stronger yields season after season.",
  c5: "High quality hybrid seeds", c6: "F1 hybrids and select open-pollinated and imported varieties across seven crop families.",
  c7: "Research-driven varieties", c8: "Each variety is documented by its plant, fruit and yield characters, so choices rest on data.",
  c9: "Better yield", c10: "Varieties selected for uniform crop stands, field holding and marketable produce.",
  c11: "Trusted by farmers and dealers", c12: "Support at every step for growers, and a network of dealers that carries the range.",
  c13: "years of experience", c14: "farmers served", c15: "dealers in the network", c16: "states covered", c17: "quality assured seed",
  // leadership
  l1: "Mr. Sharma", l2: "Official portrait to follow", l3: "Executive leadership · Owner", l4: "Leadership rooted in experience.",
  l5: "Director, Takoyama Plant Science Japan Pvt. Ltd.", l6: "years of professional experience", l7: "years of agricultural field knowledge",
  l8: "With over 30 years of professional experience and more than 25 years of field knowledge, Mr. Mahesh Chandra Sharma brings extensive insight into the seed industry, agricultural markets and evolving grower requirements.",
  l9: "His experience spans practical field understanding, market intelligence, product perspective and agricultural business development. As Director of Takoyama Plant Science Japan Pvt. Ltd., he contributes this understanding to the company’s product portfolio and to its relationships across the seed and farming ecosystem.",
  l10: "Seed industry expertise", l11: "Field intelligence", l12: "Market research & insight", l13: "Strategic business development", l14: "Agricultural product understanding", l15: "Industry relationships",
  l16: "Experience. Market insight. A lasting commitment to agriculture.", l17: "Connect with Mr. Sharma", l18: "Schedule a meeting",
  // catalogue
  s1: "Seed catalogue", s2: "Find the right variety for your field.",
  s3: "Search by crop or variety, filter by family and seed type, and open any card for its full specification sheet.",
  s4: "Search varieties", s5: "Seed type", s6: "All seed types", s7: "F1 Hybrid", s8: "Variety", s9: "Imported", s10: "Sort",
  s11: "Sort by crop family", s12: "Highest yield first", s13: "Earliest harvest first", s14: "Variety A to Z", s15: "All seeds",
  s16: "First harvest", s17: "Yield", s18: "View details", s19: "Family", s20: "Specification sheet available · photograph to follow",
  s21: "Search crop or variety, e.g. tomato, Rishi, heat tolerant", s22: "Crop family", s23: "Add to comparison",
  // field data
  p1: "Field data", p2: "Yield and earliness, variety by variety.",
  p3: "Published yield ranges and days to first harvest from our variety specification sheets. Select a family, then any row to open its sheet.",
  p4: "Yield, q/ha", p5: "Days to first harvest", p6: "Ranges are as stated on each variety's specification sheet. Actual results depend on season, soil, region and crop management.", p7: "Measure",
  // process
  w1: "How we work", w2: "From variety selection to your farm.",
  w3: "A streamlined process ensures the best quality seed reaches every grower: a wide range of hybrids with high yield potential, quality you can trust, and relationships you can count on.",
  w4: "Advanced research", w5: "Varieties are selected and characterised for plant habit, produce quality and yield.",
  w6: "Quality assurance", w7: "Seed is tested before release, so growers start with dependable germination.",
  w8: "Modern processing", w9: "Advanced, modern seed processing that meets high standards of quality and performance.",
  w10: "Wide distribution", w11: "A pan-India dealer network with a farmer-first approach and support at every step.",
  w12: "Partnership beyond the packet.", w13: "Direct sourcing from farmers", w14: "We source directly from farms to grow quality produce and deliver only the best.",
  w15: "Private label solutions", w16: "Labelling with your company name and brand details, to your specification.",
  w17: "Experienced team", w18: "Professionals who understand crops, seasons and the needs of the market.",
  // growers and dealers
  g1: "Growers & dealers", g2: "Two journeys, one commitment to the harvest.", g3: "For growers", g4: "Choose with the full picture.",
  g5: "Compare varieties by maturity, produce character and yield, and speak to our team about what suits your season and region.",
  g6: "Specification sheets for every documented variety", g7: "Side-by-side comparison of up to three varieties", g8: "Direct advice on WhatsApp",
  g9: "Browse varieties", g10: "Ask our team", g11: "For dealers & distributors", g12: "Grow your business with a trusted range.",
  g13: "Join a network that reaches growers across India, with private label options for partners who want their own brand.",
  g14: "Dealership and distribution enquiries", g15: "Private label seed with your brand details", g16: "Pricing, availability and technical support", g17: "Explore a distribution partnership",
  t1: "“Excellent germination and high yield! Takoyama seeds are truly reliable.”", t2: "“The quality of seeds is outstanding. My crops have never been better.”", t3: "“Timely delivery and great customer support. Highly recommended!”",
  t4: "Farmer, Maharashtra", t5: "Farmer, Rajasthan", t6: "Farmer, Punjab",
  // insights
  i1: "Insights", i2: "Notes from the field.", i3: "All articles", i4: "10 benefits of quality vegetable seeds", i5: "How we ensure farm fresh quality", i6: "Healthy farming tips for better yield",
  i7: "2 July 2026 · Seed quality", i8: "2 July 2026 · Quality", i9: "2 July 2026 · Agronomy",
  // leaders
  m1: "Connect with leadership", m2: "Every valuable partnership begins with a conversation.",
  m3: "For business proposals, strategic collaborations, distribution opportunities and important organisational enquiries, connect with the owner or the appropriate Takoyama leadership representative.",
  m4: "Connect with management", m5: "Request a call back", m6: "Submit a business proposal", m7: "Director", m8: "Business proposals, partnerships and strategic enquiries",
  m9: "Request a conversation →", m10: "CEO / Managing Director", m11: "To be announced", m12: "Name and contact will be added once approved",
  m13: "Business Head", m14: "Dealer & Distribution Head", m15: "Regional Managers", m16: "Customer Relations Team",
  // region
  r1: "Regional connect", r2: "Your agricultural business connection, closer to you.", r3: "Choose your state or enter your PIN code to see who handles enquiries for your area.",
  r4: "State", r5: "Select your state", r6: "PIN code", r7: "Your enquiry is handled by", r8: "Central team · Head office, Delhi", r9: "Enquire for this region", r10: "Directions",
  // contact
  k1: "Contact", k2: "Let’s grow together.", k3: "Every enquiry gets a reference number and reaches the right team, in the language you are most comfortable with.",
  k4: "Official WhatsApp Business channel", k5: "Chat with the Takoyama team", k6: "Email", k7: "Head office", k8: "How can we assist you today?",
  k9: "Farmer / Grower", k10: "Varieties, sowing and availability", k11: "Dealer / Retailer", k12: "Stock the Takoyama range", k13: "Distributor", k14: "Regional distribution partnership",
  k15: "Institution", k16: "Bulk and institutional supply", k17: "Management", k18: "Proposals and executive meetings", k19: "Something else", k20: "Any other enquiry",
  k21: "WhatsApp communities", k22: "Opt-in only. Nobody is added without asking. In a group, other members can see your number, so join only the ones you want.",
  k23: "Farmer information community", k24: "Seasonal sowing advice and variety news", k25: "Ask to join", k26: "Product updates", k27: "New varieties and availability",
  k28: "Dealer & distributor network", k29: "Trade updates for business partners", k30: "Regional farmer communities", k31: "Updates in your language for your region",
  // footer
  o1: "High quality hybrid vegetable seed for better germination, healthy crop growth and improved productivity.", o2: "Seed families", o3: "Company", o4: "About us", o5: "Quality & process",
  o6: "Send an enquiry", o7: "Regional contacts", o8: "Leadership", o9: "Takoyama Plant Science Japan Pvt. Ltd. All rights reserved.", o10: "Product photographs © Takoyama Plant Science. Yield figures are indicative.",
  o11: "Privacy.", o12: "Details you share in an enquiry are used only to respond to it and to route it to the right team. We do not publish them, add you to any group without your request, or keep your details in this browser. Only your language choice is remembered, and only if you ask. To have your enquiry data removed, write to takoyamaplantsciencejapan@gmail.com quoting your reference number.",
  // compare and detail
  d1: "Clear", d2: "Compare", d3: "Compare varieties", d4: "Highlighted values show the higher yield and earliest harvest among the selection.", d5: "Ask about these on WhatsApp", d6: "Close",
  d7: "Notes", d8: "Specifications are shown as published by the company, in English.",
  // spec labels (as used on the company spec sheets)
  x1: "Foliage", x2: "First marketable produce", x3: "Root shape", x4: "Root colour", x5: "Root flesh", x6: "Root weight", x7: "Ball size", x8: "Root surface",
  x9: "Skin", x10: "Flesh", x11: "Taste", x12: "Maturity", x13: "Suitable for", x14: "Segment", x15: "Root core", x16: "Root length",
  x17: "Leaf crown", x18: "Plant habit", x19: "Fruit colour", x20: "Fruit shape", x21: "Spines", x22: "Fruit length", x23: "Fruit weight", x24: "Fruit surface",
  x25: "Vines and foliage", x26: "Harvesting starts", x27: "Fruit skin colour", x28: "Flesh colour", x29: "Seed content", x30: "Fruits per plant", x31: "Skin colour", x32: "TSS",
  x33: "Fruit skin", x34: "Texture", x35: "Pedicel attachment", x36: "Shoulder colour", x37: "Colour on ripening", x38: "Crop duration", x39: "Picking starts", x40: "Plant height",
  x41: "Fruit diameter", x42: "Pungency", x43: "First harvest", x44: "Leaf type", x45: "Fruit tenderness", x46: "Locules", x47: "Plant frame", x48: "Head maturity",
  x49: "Heads", x50: "Head weight", x51: "Field holding", x52: "Plant type", x53: "Curd shape", x54: "Curd colour", x55: "Curd weight", x56: "Blanching",
  x57: "Head shape", x58: "Head colour", x59: "Florets", x60: "Knob shape", x61: "Knob colour", x62: "Knob weight", x63: "Bulb shape", x64: "Bulb colour",
  x65: "Storage", x66: "Leaf colour", x67: "Aroma", x68: "Pod shape", x69: "Pod colour", x70: "Grains per pod", x71: "Duration", x72: "Siliqua",
  x73: "Seed colour", x74: "Seed shape",
  // commerce (v1.2)
  b1: "What makes this variety distinctive", b2: "Commercial quantities and pack configurations available on request.", b3: "Request quantity & pack details", b4: "On-demand supply enquiry",
  b5: "On-demand requests are subject to product availability, commercial feasibility and confirmation by the authorised Takoyama team.",
  b6: "Track your enquiry", b7: "Enter the reference number you received and the last 4 digits of your mobile number.", b8: "Reference number", b9: "Last 4 digits of mobile", b10: "Check status",
  b11: "Grid", b12: "List", b13: "Bulk / on-demand supply", b14: "Custom quantities, institutional and distributor volumes",
  // detail, tracker, bulk form (v1.2)
  e1: "days to first harvest", e2: "yield, q/ha", e3: "Plant and produce characters", e4: "A detailed specification sheet for this variety is available from our team on request.",
  e5: "Interested in this variety? Let’s discuss", e6: "In comparison", e7: "Add to compare", e8: "Related varieties", e9: "No varieties match. Try another crop name or clear the filters.",
  e10: "Please check the reference number and the 4 digits.", e11: "Online tracking starts once the company's secure database is connected. Until then, please ask on WhatsApp with your reference number.",
  e12: "Checking…", e13: "No enquiry found with these details.", e14: "Could not check right now. Please try again or ask on WhatsApp.", e15: "Open approved payment request",
  e16: "Enquiry received", e17: "Under commercial review", e18: "Our team has contacted you", e19: "Meeting scheduled", e20: "In discussion", e21: "In progress", e22: "Closed",
  e23: "Awaiting team confirmation", e24: "Awaiting management approval", e25: "Quotation issued", e26: "Advance payment requested", e27: "Payment verification pending", e28: "Payment verified",
  e29: "Order confirmed", e30: "Processing", e31: "Dispatched", e32: "Completed", e33: "On hold", e34: "Cancelled", e35: "Payment link issued",
  e36: "Required quantity", e37: "Unit", e38: "Preferred pack", e39: "Needed by", e40: "Intended use",
  e41: "Packets", e42: "Boxes", e43: "Cartons", e44: "Bulk lot", e45: "Number of seeds", e46: "Other", e47: "Trial / sample", e48: "Small pack", e49: "Standard pack", e50: "Bulk pack", e51: "Custom / not sure",
  e52: "Within 2 weeks", e53: "Within a month", e54: "Next sowing season", e55: "Flexible", e56: "Own cultivation", e57: "Resale (dealer / retailer)", e58: "Distribution", e59: "Institutional / FPO", e60: "Trial plot",
  q1: "Policies", q2: "Privacy notice", q3: "Terms of use", q4: "Refunds & cancellation", q4s: "Shipping & delivery", q4c: "Contact us", cu1: "Currently unavailable", vd1: "Videos", vd2: "From the field, on video.", vd3: "Play video", vd4: "Downloads", vd5: "Official documents.", vd6: "Download", q5: "Payment terms", q6: "Track an enquiry",
  e61: "Layout", n1: "Mr. Mahesh Chandra Sharma", n2: "Shri Mahesh Chandra Sharma", n3: "· Trust in every seed",
  n4: "Available in English, हिन्दी, ਪੰਜਾਬੀ, मराठी, ગુજરાતી, বাংলা, தமிழ், తెలుగు, ಕನ್ನಡ, മലയാളം, ଓଡ଼ିଆ, অসমীয়া and اردو.", n5: "Our team on WhatsApp",
  // requirement list (cart) and Takoyama Select
  // how ordering works
  or1: "How ordering works", or2: "From your list to a confirmed order, with no surprises.", or3: "Choose varieties and quantities online. Our team checks availability and sends a quotation. Payment is requested only after the company approves it, through a secure gateway or bank transfer.", or4: "Build your requirement list", or5: "Add several varieties with quantity and pack. The list stays on your device until you send it.", or6: "Team check and quotation", or7: "The team checks availability and sends one quotation for the whole list, with taxes and terms.", or8: "Owner approval", or9: "Advance payments and special terms are approved by the owner. Nobody approves their own request.", or10: "Secure payment and tracking", or11: "Pay by UPI, card, net banking or bank transfer through a verified gateway. Track every step with your reference number.", or12: "Open my requirement list", or13: "Online payments open once the company's payment gateway is verified. No price, stock or delivery date is shown before the quotation.",
  ca1: "Add to requirement list", ca2: "In your requirement list", ca3: "Requirement list", ca4: "Your order overview", ca5: "Product selection", ca6: "Done", ca7: "Quantity and pack", ca8: "Your step", ca9: "Your details and send", ca10: "Availability verification", ca11: "Takoyama team", ca12: "Commercial quotation", ca13: "Payment preference and approval", ca14: "Your steps:", ca15: "Team steps start after you send the list. Nothing is confirmed until the team confirms it in writing.", ca16: "Quantity", ca17: "Unit", ca18: "Preferred pack", ca19: "Packets", ca20: "Grams", ca21: "Kilograms", ca22: "Boxes", ca23: "Cartons", ca24: "Number of seeds", ca25: "Bulk lot", ca26: "Trial / sample", ca27: "Small pack", ca28: "Standard pack", ca29: "Bulk pack", ca30: "Custom / not sure", ca31: "I am buying as", ca32: "Farmer / Grower", ca33: "Dealer / Retailer", ca34: "Distributor", ca35: "Institution", ca36: "Suggested for your selection", ca37: "Alternative", ca38: "Complete your selection", ca39: "Team pick", ca40: "Add", ca41: "View", ca42: "Suggestions are based only on crop and crop family from the company's catalogue. They are not agronomic advice. Nothing is added unless you choose it.", ca43: "Takoyama Select", ca44: "Curated by the Takoyama product and commercial team", ca45: "Proposal · awaiting company approval", ca46: "No preference", ca47: "Just send my list.", ca48: "Your choice is sent as a preference. Eligibility and any benefit are confirmed by the team under the published offer rules. No offer changes the price automatically.", ca49: "No offers are running right now.", ca50: "Advance commitment privileges", ca51: "Ask our team about privileges for orders with an approved advance payment. Advance payment is never required automatically.", ca52: "This list is saved only on this device (varieties and quantities, no personal details). No prices, stock or delivery dates are shown here: the team quotes after checking availability.", ca53: "Clear list", ca54: "Continue to commercial confirmation", ca55: "Send updated list", ca56: "Add a quantity for each variety to continue.", ca57: "Close", ca58: "Selected by the Takoyama product team", ca59: "Browse varieties", ca60: "Product knowledge privilege", ca61: "Specification sheets and crop-planning information for the varieties in your list.", ca62: "Digital material approved by the company.", ca63: "Curated order review", ca64: "The product team reviews your list and suggests suitable alternatives from the range.", ca65: "Advisory only. No agronomic guarantee.", ca66: "Priority enquiry handling", ca67: "Your list is routed to a designated team member for follow-up.", ca68: "Subject to the team's actual capacity.", ca69: "Dealer assortment support", ca70: "Help planning a balanced assortment across crop families for your shop.", ca71: "For registered dealers and retailers.", ca72: "Consolidated bulk quotation", ca73: "One structured quotation for all varieties in your list.", ca74: "Quotation after availability is verified.", ca75: "Digital order documentation and tracking", ca76: "Priority coordination, subject to team capacity", ca77: "Approved seasonal product information", ca79: "Your list is empty. Add varieties from the catalogue.", ca78: "For eligible orders where an advance payment has been approved by the company.",
};/* Crop names: shown as "<translation> (<English>)" in every other language. */
PG.crops = ["Beet root", "Carrot", "Radish", "Turnip", "Bitter gourd", "Bottle gourd", "Cucumber", "Kakri", "Pumpkin", "Sponge gourd", "Squash, green round", "Summer squash", "Tinda", "Ridge gourd", "Round gourd",
  "Musk melon", "Water melon", "Bhindi", "Brinjal", "Capsicum", "Chilli", "Tomato", "Broccoli", "Cabbage", "Knol khol", "Cauliflower", "Coriander", "Onion", "Palak", "Spinach", "Beans", "Mustard (gobhi sarson)", "Mustard (guchchedar)", "Peas", "Mustard"];
/* Language files call PG.add(lang, strings, crops[], specLabels[], patterns).
   crops[] and specLabels[] follow the order of PG.crops and x1..x74 above. */
PG.states = ["Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"];
PG.add = (L, o, crops, specs, p, states) => {
  const d = Object.assign({}, o, { p, crops: {}, states: {} });
  PG.states.forEach((c, i) => { if (states && states[i]) d.states[c] = states[i]; });
  PG.crops.forEach((c, i) => { if (crops && crops[i]) d.crops[c] = crops[i]; });
  (specs || []).forEach((s, i) => { if (s) d["x" + (i + 1)] = s; });
  PG[L] = d;
};
