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

  /* PR messages in the Director's name, for the company's PR team. Shown in the dashboard
     (Reach plan → PR messages) with copy buttons, in English and Hindi. {site} becomes the
     live site address with ?src=<channel>, so the dashboard counts where enquiries came from.
     Text in [square brackets] is for the team to fill in or delete before sending.
     Send only to people and groups who agreed to hear from Takoyama; mark paid posts as paid. */
  prMessages: [
    { channel: "whatsapp", name: "Dealer and distributor introduction",
      note: "One-to-one, to a dealer or distributor who shared their number with the team.",
      en: "Namaste [Name] ji,\n\nI am Mahesh Chandra Sharma, Director of Takoyama Plant Science Japan Pvt. Ltd., New Delhi.\n\nWe supply high quality hybrid vegetable seed, chosen for germination, healthy crop growth and dependable yield. Our full catalogue, with specifications and pack options, is here: {site}\n\nWe would be glad to work with you in [Town / District]. Please reply with the crops your customers grow and our team will share a suitable assortment and a written quotation.\n\nWith regards,\nMahesh Chandra Sharma\nDirector, Takoyama Plant Science Japan Pvt. Ltd.\nWhatsApp: {whatsapp} · {email}",
      hi: "नमस्ते [नाम] जी,\n\nमैं महेश चंद्र शर्मा, टाकोयामा प्लांट साइंस जापान प्रा. लि., नई दिल्ली का निदेशक हूँ।\n\nहम उच्च गुणवत्ता वाले हाइब्रिड सब्ज़ी बीज उपलब्ध कराते हैं, जिन्हें अच्छे अंकुरण, स्वस्थ फसल और भरोसेमंद उपज के लिए चुना गया है। हमारी पूरी सूची, विवरण और पैक विकल्पों के साथ, यहाँ देखें: {site}\n\n[शहर / ज़िला] में आपके साथ काम करना हमारे लिए प्रसन्नता की बात होगी। कृपया बताएँ कि आपके ग्राहक कौन-सी फसलें उगाते हैं, हमारी टीम उपयुक्त किस्मों की सूची और लिखित कोटेशन भेजेगी।\n\nसादर,\nमहेश चंद्र शर्मा\nनिदेशक, टाकोयामा प्लांट साइंस जापान प्रा. लि.\nव्हाट्सऐप: {whatsapp} · {email}" },
    { channel: "whatsapp", name: "Large grower and FPO",
      note: "One-to-one, to a grower or farmer producer organisation that asked about bulk supply.",
      en: "Namaste [Name] ji,\n\nThank you for your interest in Takoyama seed. I am Mahesh Chandra Sharma, Director of the company.\n\nFor bulk or on-demand supply, you can make a requirement list of the varieties you need, with quantity and pack, on our website: {site}\n\nOur team checks availability and sends one written quotation for the whole list. Payment is asked for only after the quotation is approved, through a secure link or bank transfer.\n\nPlease share your crop, area and sowing month, and our team will call you.\n\nWith regards,\nMahesh Chandra Sharma\nDirector, Takoyama Plant Science Japan Pvt. Ltd.",
      hi: "नमस्ते [नाम] जी,\n\nटाकोयामा के बीजों में रुचि दिखाने के लिए धन्यवाद। मैं महेश चंद्र शर्मा, कंपनी का निदेशक हूँ।\n\nथोक या ऑर्डर पर आपूर्ति के लिए आप हमारी वेबसाइट पर ज़रूरी किस्मों की सूची, मात्रा और पैक के साथ, बना सकते हैं: {site}\n\nहमारी टीम उपलब्धता जाँचकर पूरी सूची का एक लिखित कोटेशन भेजती है। भुगतान केवल कोटेशन स्वीकृत होने के बाद, सुरक्षित लिंक या बैंक ट्रांसफ़र से लिया जाता है।\n\nकृपया अपनी फसल, रकबा और बुवाई का महीना बताएँ, हमारी टीम आपसे संपर्क करेगी।\n\nसादर,\nमहेश चंद्र शर्मा\nनिदेशक, टाकोयामा प्लांट साइंस जापान प्रा. लि." },
    { channel: "whatsapp", name: "Media and press introduction",
      note: "To a journalist, agri magazine or channel. Offer an interview; send no figures the company has not confirmed.",
      en: "Namaste [Name] ji,\n\nI am Mahesh Chandra Sharma, Director of Takoyama Plant Science Japan Pvt. Ltd., a vegetable seed company with its head office in Delhi.\n\nWe have recently brought our complete seed catalogue online, in 13 Indian languages, so that growers and dealers can see variety details and send requirements directly: {site}\n\nI would welcome a conversation with [Publication / Channel] about quality seed and how growers can plan each season with confidence. I am available for an interview at your convenience.\n\nWith regards,\nMahesh Chandra Sharma\nDirector, Takoyama Plant Science Japan Pvt. Ltd.\n{whatsapp} · {email}",
      hi: "नमस्ते [नाम] जी,\n\nमैं महेश चंद्र शर्मा, टाकोयामा प्लांट साइंस जापान प्रा. लि. का निदेशक हूँ। हमारी सब्ज़ी बीज कंपनी का मुख्यालय दिल्ली में है।\n\nहमने हाल ही में अपनी पूरी बीज सूची 13 भारतीय भाषाओं में ऑनलाइन उपलब्ध कराई है, ताकि किसान और डीलर किस्मों का विवरण देखकर सीधे अपनी ज़रूरत भेज सकें: {site}\n\nगुणवत्तापूर्ण बीज और हर मौसम की बेहतर योजना पर [प्रकाशन / चैनल] से बातचीत करना मेरे लिए खुशी की बात होगी। आपकी सुविधा के अनुसार मैं साक्षात्कार के लिए उपलब्ध हूँ।\n\nसादर,\nमहेश चंद्र शर्मा\nनिदेशक, टाकोयामा प्लांट साइंस जापान प्रा. लि.\n{whatsapp} · {email}" },
    { channel: "whatsapp", name: "Season broadcast (opted-in list)",
      note: "Short broadcast to people who joined the company's WhatsApp list. Never to bought or scraped numbers.",
      en: "Namaste from Takoyama Plant Science.\n\nThe [Rabi / Kharif / Zaid] sowing season is near. See our vegetable seed varieties with full specifications and send your requirement list here: {site}\n\nOur team replies with availability and a written quotation.\n\n— Mahesh Chandra Sharma, Director\nReply STOP to stop these messages.",
      hi: "टाकोयामा प्लांट साइंस की ओर से नमस्ते।\n\n[रबी / खरीफ़ / ज़ायद] बुवाई का मौसम नज़दीक है। हमारी सब्ज़ी बीज किस्मों का पूरा विवरण देखें और अपनी ज़रूरत की सूची यहाँ भेजें: {site}\n\nहमारी टीम उपलब्धता और लिखित कोटेशन के साथ जवाब देगी।\n\n— महेश चंद्र शर्मा, निदेशक\nये संदेश बंद करने के लिए STOP लिखें।" },
    { channel: "facebook", name: "Page introduction post",
      note: "First post or pinned post on the company Facebook page.",
      en: "A message from our Director\n\nNamaste. I am Mahesh Chandra Sharma, Director of Takoyama Plant Science Japan Pvt. Ltd.\n\nOur work is simple: high quality hybrid vegetable seed, chosen for germination, healthy crop growth and dependable yield, so that growers can plan each season with confidence.\n\nOur full catalogue is now online in 13 Indian languages. Growers, dealers and distributors can see every variety, make a requirement list and get a written quotation from our team: {site}\n\nहर दाने पर विश्वास है · Trust in every seed.\n\n#TakoyamaPlantScience #VegetableSeeds #HybridSeeds #Kisan #Agriculture",
      hi: "हमारे निदेशक का संदेश\n\nनमस्ते। मैं महेश चंद्र शर्मा, टाकोयामा प्लांट साइंस जापान प्रा. लि. का निदेशक हूँ।\n\nहमारा काम सीधा है: उच्च गुणवत्ता वाले हाइब्रिड सब्ज़ी बीज, जिन्हें अच्छे अंकुरण, स्वस्थ फसल और भरोसेमंद उपज के लिए चुना गया है, ताकि किसान हर मौसम की योजना भरोसे के साथ बना सकें।\n\nहमारी पूरी बीज सूची अब 13 भारतीय भाषाओं में ऑनलाइन है। किसान, डीलर और वितरक हर किस्म देख सकते हैं, अपनी ज़रूरत की सूची बना सकते हैं और हमारी टीम से लिखित कोटेशन पा सकते हैं: {site}\n\nहर दाने पर विश्वास है।\n\n#टाकोयामा #सब्ज़ीबीज #किसान #खेती #TakoyamaPlantScience" },
    { channel: "facebook", name: "How ordering works post",
      note: "Explains the four-step ordering process shown on the website.",
      en: "How to order from Takoyama, in four steps:\n\n1. Build your requirement list on our website, with quantity and pack for each variety.\n2. Our team checks availability and sends one written quotation.\n3. The quotation is approved by company management.\n4. If an advance is needed, you receive a secure payment link from our official number. Pay by UPI, card, net banking or bank transfer, and track every step.\n\nWe never ask for your UPI PIN, OTP or card details on a call or message.\n\nStart here: {site}\n\n— Mahesh Chandra Sharma, Director",
      hi: "टाकोयामा से ऑर्डर करें, चार आसान चरणों में:\n\n1. हमारी वेबसाइट पर अपनी ज़रूरत की सूची बनाएँ, हर किस्म की मात्रा और पैक के साथ।\n2. हमारी टीम उपलब्धता जाँचकर एक लिखित कोटेशन भेजती है।\n3. कोटेशन को कंपनी प्रबंधन स्वीकृत करता है।\n4. अग्रिम भुगतान ज़रूरी हो तो आपको हमारे आधिकारिक नंबर से सुरक्षित भुगतान लिंक मिलता है। UPI, कार्ड, नेट बैंकिंग या बैंक ट्रांसफ़र से भुगतान करें और हर चरण ट्रैक करें।\n\nहम कभी भी कॉल या संदेश पर आपका UPI पिन, OTP या कार्ड विवरण नहीं माँगते।\n\nयहाँ से शुरू करें: {site}\n\n— महेश चंद्र शर्मा, निदेशक" },
    { channel: "facebook", name: "Dealer network invitation post",
      note: "Invites dealers and distributors. Add regions only where the company is ready to supply.",
      en: "Dealers and distributors: let's grow together.\n\nTakoyama Plant Science is building its dealer network in [Region / States]. Our catalogue covers 77 vegetable seed varieties across 7 crop families, with specifications for each.\n\nIf you run an agri-input or seed shop, send us your shop name and town through our website, or message us on WhatsApp at {whatsapp}. Our team will share an assortment suited to your customers and a written quotation.\n\n{site}\n\n— Mahesh Chandra Sharma, Director",
      hi: "डीलर और वितरक साथियों, आइए साथ मिलकर आगे बढ़ें।\n\nटाकोयामा प्लांट साइंस [क्षेत्र / राज्य] में अपना डीलर नेटवर्क बना रहा है। हमारी सूची में 7 फसल परिवारों की 77 सब्ज़ी बीज किस्में हैं, हर किस्म के पूरे विवरण के साथ।\n\nयदि आपकी कृषि-इनपुट या बीज की दुकान है, तो अपनी दुकान का नाम और शहर हमारी वेबसाइट से भेजें, या व्हाट्सऐप {whatsapp} पर संदेश करें। हमारी टीम आपके ग्राहकों के अनुसार किस्मों की सूची और लिखित कोटेशन भेजेगी।\n\n{site}\n\n— महेश चंद्र शर्मा, निदेशक" },
    { channel: "instagram", name: "Profile bio",
      note: "Instagram bio, about 150 characters. Put the website link (with ?src=instagram) in the link field.",
      en: "Takoyama Plant Science 🌱 High quality hybrid vegetable seed · Delhi\nहर दाने पर विश्वास है · Trust in every seed\nOrders & dealers: WhatsApp {whatsapp}",
      hi: "टाकोयामा प्लांट साइंस 🌱 उच्च गुणवत्ता के हाइब्रिड सब्ज़ी बीज · दिल्ली\nहर दाने पर विश्वास है\nऑर्डर व डीलरशिप: व्हाट्सऐप {whatsapp}" },
    { channel: "instagram", name: "Director's message reel caption",
      note: "Caption for a short reel where Mr. Sharma introduces the company.",
      en: "A word from our Director, Mahesh Chandra Sharma 🌱\n\nQuality seed is where every good season begins. That is why we choose our hybrid vegetable seed for germination, healthy crop growth and dependable yield.\n\nSee all varieties and make your requirement list: link in bio.\n\nहर दाने पर विश्वास है · Trust in every seed\n\n#TakoyamaPlantScience #VegetableSeeds #HybridSeeds #Kisan #IndianFarmers #Agriculture",
      hi: "हमारे निदेशक महेश चंद्र शर्मा का संदेश 🌱\n\nअच्छी फसल की शुरुआत अच्छे बीज से होती है। इसलिए हम अपने हाइब्रिड सब्ज़ी बीज अच्छे अंकुरण, स्वस्थ फसल और भरोसेमंद उपज के लिए चुनते हैं।\n\nसभी किस्में देखें और अपनी ज़रूरत की सूची बनाएँ: लिंक बायो में।\n\nहर दाने पर विश्वास है\n\n#टाकोयामा #सब्ज़ीबीज #किसान #खेती #TakoyamaPlantScience" },
    { channel: "instagram", name: "Variety spotlight caption",
      note: "Fill in only figures from the approved specification sheet. No yield or income promises.",
      en: "Variety spotlight: [Crop] [Variety] 🌱\n\n• [Feature 1 from the spec sheet]\n• [Feature 2 from the spec sheet]\n• Suited to: [season / region from the spec sheet]\n\nFull specifications and pack options: link in bio, or WhatsApp {whatsapp}.\n\n#TakoyamaPlantScience #[Crop]Seeds #VegetableSeeds #Kisan",
      hi: "किस्म परिचय: [फसल] [किस्म] 🌱\n\n• [विवरण पत्र से विशेषता 1]\n• [विवरण पत्र से विशेषता 2]\n• उपयुक्त: [विवरण पत्र के अनुसार मौसम / क्षेत्र]\n\nपूरा विवरण और पैक विकल्प: लिंक बायो में, या व्हाट्सऐप {whatsapp}।\n\n#टाकोयामा #सब्ज़ीबीज #किसान #TakoyamaPlantScience" },
    { channel: "instagram", name: "Reply to a creator or collaboration request",
      note: "DM reply to an agri creator or page. Any paid collaboration needs the owner's approval and a paid-partnership label.",
      en: "Namaste, and thank you for reaching out to Takoyama Plant Science.\n\nWe are glad to hear from creators who work with growers. Please share your page, your audience's main regions and crops, and the kind of collaboration you have in mind. Our team will get back to you after review.\n\nRegards,\nTeam Takoyama, for Mahesh Chandra Sharma, Director\n{email}",
      hi: "नमस्ते, टाकोयामा प्लांट साइंस से संपर्क करने के लिए धन्यवाद।\n\nकिसानों के साथ काम करने वाले क्रिएटर्स से जुड़ना हमें अच्छा लगता है। कृपया अपना पेज, आपके दर्शकों के मुख्य क्षेत्र और फसलें, और आप किस तरह का सहयोग सोच रहे हैं, यह बताएँ। समीक्षा के बाद हमारी टीम आपसे संपर्क करेगी।\n\nसादर,\nटीम टाकोयामा, निदेशक महेश चंद्र शर्मा की ओर से\n{email}" },
  ],

  communities: [
    { id: "farmers", name: "Farmer information community", line: "Seasonal sowing advice and variety news", link: null },
    { id: "products", name: "Product updates", line: "New varieties and availability", link: null },
    { id: "dealers", name: "Dealer & distributor network", line: "Trade updates for business partners", link: null },
    { id: "regional", name: "Regional farmer communities", line: "Updates in your language for your region", link: null },
  ],
};
