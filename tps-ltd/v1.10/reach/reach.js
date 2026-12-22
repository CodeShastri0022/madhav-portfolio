/* Takoyama reach pages: regional landing pages, kisan-mela QR form, dealer sign-up.
   - Saves to the company database only when it is connected (config.js); the page says "received"
     ONLY after the database confirms. Otherwise it offers WhatsApp with the details filled in.
   - Campaign codes come from the link (utm_* or ?e= for an event) and go with the record. No cookies, no profiling.
   - Text in Hindi, Punjabi, Marathi, Gujarati, Kannada, Assamese and English; ?lang= picks one. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const Q = new URLSearchParams(location.search);
  const CFG = (() => { try { return Function("return typeof CONFIG !== 'undefined' ? CONFIG : null")(); } catch (_) { return null; } })() || {};
  const SB = CFG.supabase || {};
  const LIVE = !!(SB.url && SB.anonKey);
  const H = { apikey: SB.anonKey, ...(/^eyJ/.test(SB.anonKey || "") ? { authorization: "Bearer " + SB.anonKey } : {}), "content-type": "application/json" };
  const clean = (v, n) => String(v || "").toLowerCase().trim().replace(/[^a-z0-9._-]/g, "-").slice(0, n) || undefined;
  const CROPS = ["Beet root", "Carrot", "Radish", "Turnip", "Bitter gourd", "Bottle gourd", "Sponge gourd", "Ridge gourd", "Cucumber", "Pumpkin", "Musk melon", "Water melon", "Tomato", "Chilli", "Capsicum", "Brinjal", "Bhindi", "Cabbage", "Cauliflower", "Broccoli", "Onion", "Spinach", "Coriander", "Peas", "Beans", "Mustard"];
  const STATES = ["Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"];

  const T = {
    en: { dealerOk: "Received. Our team will check your details and contact you.", name: "Your name", mobile: "Mobile number", place: "Village / town and district", state: "State", crops: "Crops you are interested in", consent: "I agree that the Takoyama team may call or WhatsApp me about seeds. My details will not be shared with anyone else.", send: "Send", sending: "Sending…", ok: "Received. Your reference is", okNote: "Our team will contact you. Keep this number for follow-up.", fail: "We could not save this online just now. Please send it on WhatsApp so it reaches the team.", wa: "Send on WhatsApp", need: "Please fill your name, a 10-digit mobile number and tick the agreement.", firm: "Shop / firm name", kind: "You are a", kinds: { dealer: "Dealer", distributor: "Distributor", retailer: "Retailer", fpo: "FPO / farmer group" }, pin: "PIN code", note: "Anything else (optional)", melaH: "Meet Takoyama", melaP: "Leave your number. Our team will call you about vegetable seeds for your farm.", dealerH: "Become a Takoyama dealer", dealerP: "Share your details. Our team will check them and contact you. There is no fee to apply.", offline: "Online saving is not switched on yet. Please send your details on WhatsApp.", lang: "Language" },
    hi: { dealerOk: "मिल गया। हमारी टीम आपकी जानकारी जाँच कर आपसे संपर्क करेगी।", name: "आपका नाम", mobile: "मोबाइल नंबर", place: "गाँव / कस्बा और ज़िला", state: "राज्य", crops: "किन फ़सलों में रुचि है", consent: "मैं सहमत हूँ कि Takoyama टीम बीज के बारे में मुझे फ़ोन या WhatsApp कर सकती है। मेरी जानकारी किसी और को नहीं दी जाएगी।", send: "भेजें", sending: "भेजा जा रहा है…", ok: "मिल गया। आपका संदर्भ नंबर है", okNote: "हमारी टीम आपसे संपर्क करेगी। यह नंबर संभाल कर रखें।", fail: "अभी ऑनलाइन सेव नहीं हो सका। कृपया WhatsApp पर भेजें ताकि टीम तक पहुँचे।", wa: "WhatsApp पर भेजें", need: "कृपया नाम, 10 अंकों का मोबाइल नंबर भरें और सहमति पर टिक करें।", firm: "दुकान / फ़र्म का नाम", kind: "आप हैं", kinds: { dealer: "डीलर", distributor: "डिस्ट्रीब्यूटर", retailer: "रिटेलर", fpo: "FPO / किसान समूह" }, pin: "पिन कोड", note: "और कुछ (वैकल्पिक)", melaH: "Takoyama से मिलिए", melaP: "अपना नंबर छोड़िए। हमारी टीम आपके खेत के लिए सब्ज़ी बीज के बारे में फ़ोन करेगी।", dealerH: "Takoyama डीलर बनें", dealerP: "अपनी जानकारी दीजिए। हमारी टीम जाँच करके आपसे संपर्क करेगी। आवेदन की कोई फ़ीस नहीं है।", offline: "ऑनलाइन सेव अभी चालू नहीं है। कृपया WhatsApp पर भेजें।", lang: "भाषा" },
    pa: { dealerOk: "ਮਿਲ ਗਿਆ। ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੀ ਜਾਣਕਾਰੀ ਜਾਂਚ ਕੇ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗੀ।", name: "ਤੁਹਾਡਾ ਨਾਮ", mobile: "ਮੋਬਾਈਲ ਨੰਬਰ", place: "ਪਿੰਡ / ਕਸਬਾ ਅਤੇ ਜ਼ਿਲ੍ਹਾ", state: "ਰਾਜ", crops: "ਕਿਹੜੀਆਂ ਫ਼ਸਲਾਂ ਵਿੱਚ ਦਿਲਚਸਪੀ ਹੈ", consent: "ਮੈਂ ਸਹਿਮਤ ਹਾਂ ਕਿ Takoyama ਟੀਮ ਬੀਜਾਂ ਬਾਰੇ ਮੈਨੂੰ ਫ਼ੋਨ ਜਾਂ WhatsApp ਕਰ ਸਕਦੀ ਹੈ। ਮੇਰੀ ਜਾਣਕਾਰੀ ਕਿਸੇ ਹੋਰ ਨੂੰ ਨਹੀਂ ਦਿੱਤੀ ਜਾਵੇਗੀ।", send: "ਭੇਜੋ", sending: "ਭੇਜਿਆ ਜਾ ਰਿਹਾ ਹੈ…", ok: "ਮਿਲ ਗਿਆ। ਤੁਹਾਡਾ ਹਵਾਲਾ ਨੰਬਰ ਹੈ", okNote: "ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗੀ। ਇਹ ਨੰਬਰ ਸੰਭਾਲ ਕੇ ਰੱਖੋ।", fail: "ਹੁਣੇ ਔਨਲਾਈਨ ਸੇਵ ਨਹੀਂ ਹੋ ਸਕਿਆ। ਕਿਰਪਾ ਕਰਕੇ WhatsApp 'ਤੇ ਭੇਜੋ।", wa: "WhatsApp 'ਤੇ ਭੇਜੋ", need: "ਕਿਰਪਾ ਕਰਕੇ ਨਾਮ, 10 ਅੰਕਾਂ ਦਾ ਮੋਬਾਈਲ ਨੰਬਰ ਭਰੋ ਅਤੇ ਸਹਿਮਤੀ 'ਤੇ ਟਿੱਕ ਕਰੋ।", firm: "ਦੁਕਾਨ / ਫ਼ਰਮ ਦਾ ਨਾਮ", kind: "ਤੁਸੀਂ ਹੋ", kinds: { dealer: "ਡੀਲਰ", distributor: "ਡਿਸਟ੍ਰੀਬਿਊਟਰ", retailer: "ਰਿਟੇਲਰ", fpo: "FPO / ਕਿਸਾਨ ਸਮੂਹ" }, pin: "ਪਿੰਨ ਕੋਡ", note: "ਹੋਰ ਕੁਝ (ਵਿਕਲਪਿਕ)", melaH: "Takoyama ਨੂੰ ਮਿਲੋ", melaP: "ਆਪਣਾ ਨੰਬਰ ਛੱਡੋ। ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੇ ਖੇਤ ਲਈ ਸਬਜ਼ੀ ਬੀਜਾਂ ਬਾਰੇ ਫ਼ੋਨ ਕਰੇਗੀ।", dealerH: "Takoyama ਡੀਲਰ ਬਣੋ", dealerP: "ਆਪਣੀ ਜਾਣਕਾਰੀ ਦਿਓ। ਸਾਡੀ ਟੀਮ ਜਾਂਚ ਕਰਕੇ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗੀ। ਅਰਜ਼ੀ ਦੀ ਕੋਈ ਫ਼ੀਸ ਨਹੀਂ।", offline: "ਔਨਲਾਈਨ ਸੇਵ ਅਜੇ ਚਾਲੂ ਨਹੀਂ। ਕਿਰਪਾ ਕਰਕੇ WhatsApp 'ਤੇ ਭੇਜੋ।", lang: "ਭਾਸ਼ਾ" },
    mr: { dealerOk: "मिळाले. आमची टीम तुमची माहिती तपासून तुमच्याशी संपर्क करेल.", name: "तुमचे नाव", mobile: "मोबाइल नंबर", place: "गाव / शहर आणि जिल्हा", state: "राज्य", crops: "कोणत्या पिकांमध्ये रस आहे", consent: "Takoyama टीम बियाण्यांबद्दल मला फोन किंवा WhatsApp करू शकते याला माझी संमती आहे. माझी माहिती इतर कोणालाही दिली जाणार नाही.", send: "पाठवा", sending: "पाठवत आहे…", ok: "मिळाले. तुमचा संदर्भ क्रमांक", okNote: "आमची टीम तुमच्याशी संपर्क करेल. हा क्रमांक जपून ठेवा.", fail: "आत्ता ऑनलाइन सेव्ह झाले नाही. कृपया WhatsApp वर पाठवा.", wa: "WhatsApp वर पाठवा", need: "कृपया नाव, 10 अंकी मोबाइल नंबर भरा आणि संमतीवर टिक करा.", firm: "दुकान / फर्मचे नाव", kind: "तुम्ही आहात", kinds: { dealer: "डीलर", distributor: "वितरक", retailer: "किरकोळ विक्रेता", fpo: "FPO / शेतकरी गट" }, pin: "पिन कोड", note: "आणखी काही (ऐच्छिक)", melaH: "Takoyama ला भेटा", melaP: "तुमचा नंबर द्या. आमची टीम तुमच्या शेतासाठी भाजीपाला बियाण्यांबद्दल फोन करेल.", dealerH: "Takoyama डीलर व्हा", dealerP: "तुमची माहिती द्या. आमची टीम तपासून तुमच्याशी संपर्क करेल. अर्जाला कोणतेही शुल्क नाही.", offline: "ऑनलाइन सेव्ह अजून सुरू नाही. कृपया WhatsApp वर पाठवा.", lang: "भाषा" },
    gu: { dealerOk: "મળી ગયું. અમારી ટીમ તમારી માહિતી ચકાસીને તમારો સંપર્ક કરશે.", name: "તમારું નામ", mobile: "મોબાઇલ નંબર", place: "ગામ / શહેર અને જિલ્લો", state: "રાજ્ય", crops: "કયા પાકમાં રસ છે", consent: "હું સંમત છું કે Takoyama ટીમ બિયારણ વિશે મને ફોન અથવા WhatsApp કરી શકે છે. મારી માહિતી બીજા કોઈને આપવામાં નહીં આવે.", send: "મોકલો", sending: "મોકલી રહ્યા છીએ…", ok: "મળી ગયું. તમારો સંદર્ભ નંબર છે", okNote: "અમારી ટીમ તમારો સંપર્ક કરશે. આ નંબર સાચવી રાખો.", fail: "હમણાં ઓનલાઇન સેવ થઈ શક્યું નહીં. કૃપા કરીને WhatsApp પર મોકલો.", wa: "WhatsApp પર મોકલો", need: "કૃપા કરીને નામ, 10 અંકનો મોબાઇલ નંબર ભરો અને સંમતિ પર ટિક કરો.", firm: "દુકાન / ફર્મનું નામ", kind: "તમે છો", kinds: { dealer: "ડીલર", distributor: "વિતરક", retailer: "રિટેલર", fpo: "FPO / ખેડૂત જૂથ" }, pin: "પિન કોડ", note: "બીજું કંઈ (વૈકલ્પિક)", melaH: "Takoyama ને મળો", melaP: "તમારો નંબર આપો. અમારી ટીમ તમારા ખેતર માટે શાકભાજી બિયારણ વિશે ફોન કરશે.", dealerH: "Takoyama ડીલર બનો", dealerP: "તમારી માહિતી આપો. અમારી ટીમ ચકાસીને તમારો સંપર્ક કરશે. અરજીની કોઈ ફી નથી.", offline: "ઓનલાઇન સેવ હજી ચાલુ નથી. કૃપા કરીને WhatsApp પર મોકલો.", lang: "ભાષા" },
    kn: { dealerOk: "ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ನಮ್ಮ ತಂಡ ನಿಮ್ಮ ವಿವರ ಪರಿಶೀಲಿಸಿ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ.", name: "ನಿಮ್ಮ ಹೆಸರು", mobile: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ", place: "ಊರು / ಪಟ್ಟಣ ಮತ್ತು ಜಿಲ್ಲೆ", state: "ರಾಜ್ಯ", crops: "ಯಾವ ಬೆಳೆಗಳಲ್ಲಿ ಆಸಕ್ತಿ ಇದೆ", consent: "ಬೀಜಗಳ ಬಗ್ಗೆ Takoyama ತಂಡ ನನಗೆ ಕರೆ ಅಥವಾ WhatsApp ಮಾಡಬಹುದು ಎಂದು ನಾನು ಒಪ್ಪುತ್ತೇನೆ. ನನ್ನ ವಿವರಗಳನ್ನು ಬೇರೆ ಯಾರಿಗೂ ನೀಡಲಾಗುವುದಿಲ್ಲ.", send: "ಕಳುಹಿಸಿ", sending: "ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…", ok: "ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ", okNote: "ನಮ್ಮ ತಂಡ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ. ಈ ಸಂಖ್ಯೆಯನ್ನು ಇಟ್ಟುಕೊಳ್ಳಿ.", fail: "ಈಗ ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಉಳಿಸಲು ಆಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ.", wa: "WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ", need: "ದಯವಿಟ್ಟು ಹೆಸರು, 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ತುಂಬಿ ಮತ್ತು ಒಪ್ಪಿಗೆಗೆ ಟಿಕ್ ಮಾಡಿ.", firm: "ಅಂಗಡಿ / ಸಂಸ್ಥೆಯ ಹೆಸರು", kind: "ನೀವು", kinds: { dealer: "ಡೀಲರ್", distributor: "ವಿತರಕ", retailer: "ಚಿಲ್ಲರೆ ವ್ಯಾಪಾರಿ", fpo: "FPO / ರೈತ ಗುಂಪು" }, pin: "ಪಿನ್ ಕೋಡ್", note: "ಇನ್ನೇನಾದರೂ (ಐಚ್ಛಿಕ)", melaH: "Takoyama ಅನ್ನು ಭೇಟಿ ಮಾಡಿ", melaP: "ನಿಮ್ಮ ಸಂಖ್ಯೆ ನೀಡಿ. ನಿಮ್ಮ ಹೊಲಕ್ಕೆ ತರಕಾರಿ ಬೀಜಗಳ ಬಗ್ಗೆ ನಮ್ಮ ತಂಡ ಕರೆ ಮಾಡುತ್ತದೆ.", dealerH: "Takoyama ಡೀಲರ್ ಆಗಿ", dealerP: "ನಿಮ್ಮ ವಿವರ ನೀಡಿ. ನಮ್ಮ ತಂಡ ಪರಿಶೀಲಿಸಿ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ. ಅರ್ಜಿಗೆ ಯಾವುದೇ ಶುಲ್ಕವಿಲ್ಲ.", offline: "ಆನ್‌ಲೈನ್ ಉಳಿಕೆ ಇನ್ನೂ ಆರಂಭವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ.", lang: "ಭಾಷೆ" },
    as: { dealerOk: "পোৱা গ'ল। আমাৰ দলে আপোনাৰ তথ্য পৰীক্ষা কৰি যোগাযোগ কৰিব।", name: "আপোনাৰ নাম", mobile: "মোবাইল নম্বৰ", place: "গাওঁ / চহৰ আৰু জিলা", state: "ৰাজ্য", crops: "কোনবোৰ শস্যত আগ্ৰহ আছে", consent: "মই সন্মত যে Takoyama দলে বীজৰ বিষয়ে মোক ফোন বা WhatsApp কৰিব পাৰে। মোৰ তথ্য আন কাকো দিয়া নহ'ব।", send: "পঠিয়াওক", sending: "পঠিওৱা হৈছে…", ok: "পোৱা গ'ল। আপোনাৰ প্ৰসংগ নম্বৰ", okNote: "আমাৰ দলে আপোনাৰ সৈতে যোগাযোগ কৰিব। এই নম্বৰটো ৰাখি থওক।", fail: "এতিয়া অনলাইনত সংৰক্ষণ কৰিব পৰা নগ'ল। অনুগ্ৰহ কৰি WhatsApp ত পঠিয়াওক।", wa: "WhatsApp ত পঠিয়াওক", need: "অনুগ্ৰহ কৰি নাম, ১০ অংকৰ মোবাইল নম্বৰ দিয়ক আৰু সন্মতিত টিক দিয়ক।", firm: "দোকান / প্ৰতিষ্ঠানৰ নাম", kind: "আপুনি", kinds: { dealer: "ডিলাৰ", distributor: "বিতৰক", retailer: "খুচুৰা বিক্ৰেতা", fpo: "FPO / কৃষক গোট" }, pin: "পিন কোড", note: "আন কিবা (ঐচ্ছিক)", melaH: "Takoyama ৰ সৈতে লগ পাওক", melaP: "আপোনাৰ নম্বৰ দিয়ক। আপোনাৰ খেতিৰ বাবে পাচলি বীজৰ বিষয়ে আমাৰ দলে ফোন কৰিব।", dealerH: "Takoyama ডিলাৰ হওক", dealerP: "আপোনাৰ তথ্য দিয়ক। আমাৰ দলে পৰীক্ষা কৰি যোগাযোগ কৰিব। আবেদনৰ কোনো মাচুল নাই।", offline: "অনলাইন সংৰক্ষণ এতিয়াও চালু হোৱা নাই। অনুগ্ৰহ কৰি WhatsApp ত পঠিয়াওক।", lang: "ভাষা" },
  };
  const NAMES = { en: "English", hi: "हिन्दी", pa: "ਪੰਜਾਬੀ", mr: "मराठी", gu: "ગુજરાતી", kn: "ಕನ್ನಡ", as: "অসমীয়া" };
  let L = T[Q.get("lang")] ? Q.get("lang") : (document.documentElement.lang in T ? document.documentElement.lang : "hi");
  const t = k => T[L][k] ?? T.en[k];

  const campaign = (fallback) => {
    const c = { source: clean(Q.get("utm_source"), 40), medium: clean(Q.get("utm_medium"), 40), campaign: clean(Q.get("utm_campaign") || Q.get("e"), 60), content: clean(Q.get("utm_content"), 60) };
    if (!c.source && Q.get("e")) { c.source = "qr"; c.medium = "event"; }
    if (!Object.values(c).some(Boolean) && fallback) Object.assign(c, fallback);
    Object.keys(c).forEach(k => c[k] === undefined && delete c[k]);
    return Object.keys(c).length ? c : null;
  };
  const mkRef = () => "TPS-" + (Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 4)).toUpperCase();
  const waLink = text => `https://wa.me/${CFG.whatsapp || "919910388375"}?text=${encodeURIComponent(text)}`;

  function langBar(onChange) {
    const bar = $("#lang"); if (!bar) return;
    bar.innerHTML = `<span>${esc(t("lang"))}:</span>` + Object.keys(T).map(k => `<button type="button" data-l="${k}" aria-pressed="${k === L}" lang="${k}">${NAMES[k]}</button>`).join("");
    bar.onclick = e => { const b = e.target.closest("[data-l]"); if (!b) return; L = b.dataset.l; document.documentElement.lang = L; onChange(); };
  }
  const field = (id, label, input) => `<label for="${id}">${esc(label)}</label>${input}`;
  const cropBoxes = () => `<fieldset><legend>${esc(t("crops"))}</legend><div class="chips">${CROPS.map(c => `<label class="chip"><input type="checkbox" name="crop" value="${esc(c)}"> ${esc(c)}</label>`).join("")}</div></fieldset>`;
  const stateSel = def => `<select id="f_state"><option value=""></option>${STATES.map(s => `<option ${s === def ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>`;
  const result = (html, cls) => { const r = $("#result"); r.className = "result " + (cls || ""); r.innerHTML = html; r.hidden = false; r.scrollIntoView({ behavior: "smooth", block: "center" }); };

  /* ---------- kisan mela / farmer form (saves as an enquiry) */
  function mela() {
    const form = $("#form"), keep = {};
    form.querySelectorAll("input,select,textarea").forEach(x => keep[x.id || x.value] = x.type === "checkbox" ? x.checked : x.value);
    if (!/^krishi/.test(document.body.dataset.cluster || "")) { $("#h").textContent = t("melaH"); $("#p").textContent = t("melaP"); }
    form.innerHTML = field("f_name", t("name"), `<input id="f_name" autocomplete="name" maxlength="120" required>`) +
      field("f_mobile", t("mobile"), `<input id="f_mobile" inputmode="numeric" autocomplete="tel" maxlength="14" required>`) +
      field("f_place", t("place"), `<input id="f_place" maxlength="80">`) + field("f_state", t("state"), stateSel(document.body.dataset.state)) + cropBoxes() +
      `<label class="agree"><input type="checkbox" id="f_ok"> <span>${esc(t("consent"))}</span></label><button class="btn" type="submit">${esc(t("send"))}</button>`;
    Object.entries(keep).forEach(([k, v]) => { const x = document.getElementById(k) || form.querySelector(`input[value="${CSS.escape(k)}"]`); if (x) x.type === "checkbox" ? (x.checked = v) : (x.value = v); });
    form.onsubmit = async e => {
      e.preventDefault();
      const d = { name: $("#f_name").value.trim(), mobile: $("#f_mobile").value.replace(/\D/g, "").slice(-10), place: $("#f_place").value.trim(), state: $("#f_state").value, crops: [...form.querySelectorAll("input[name=crop]:checked")].map(x => x.value) };
      if (d.name.length < 2 || !/^[6-9][0-9]{9}$/.test(d.mobile) || !$("#f_ok").checked) return result(esc(t("need")), "bad");
      const ref = mkRef(), camp = campaign({ source: "web", medium: "landing", campaign: clean(document.body.dataset.cluster || "mela", 60) });
      const text = `Takoyama ${ref}\n${d.name} · ${d.mobile}\n${[d.place, d.state].filter(Boolean).join(", ")}\n${d.crops.join(", ")}${camp?.campaign ? "\nEvent/campaign: " + camp.campaign : ""}`;
      if (!LIVE) return result(`${esc(t("offline"))}<br><a class="btn" href="${waLink(text)}">${esc(t("wa"))}</a>`);
      const btn = form.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = t("sending");
      let ok = false;
      try {
        const body = { ref, category: "farmer", name: d.name, mobile: d.mobile, language: L, state: d.state || null, district: d.place || null, consent: true, contact_pref: "call",
          details: { crops: d.crops, crop: d.crops[0] || undefined, place: d.place, event: Q.get("e") || undefined, page: location.pathname.split("/").filter(Boolean).slice(-2).join("/") }, ...(camp ? { campaign: camp } : {}) };
        const r = await fetch(`${SB.url}/rest/v1/enquiries`, { method: "POST", headers: { ...H, prefer: "return=minimal" }, body: JSON.stringify(body) });
        ok = r.ok;
      } catch (_) { ok = false; }
      btn.disabled = false; btn.textContent = t("send");
      if (ok) { form.reset(); result(`<b>${esc(t("ok"))} ${esc(ref)}</b><br>${esc(t("okNote"))}`, "good"); }
      else result(`${esc(t("fail"))}<br><a class="btn" href="${waLink(text)}">${esc(t("wa"))}</a>`, "bad");
    };
  }

  /* ---------- dealer sign-up (saves into Contacts & resources as New) */
  function dealer() {
    $("#h").textContent = t("dealerH"); $("#p").textContent = t("dealerP");
    const form = $("#form");
    form.innerHTML = field("f_kind", t("kind"), `<select id="f_kind">${Object.entries(t("kinds")).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("")}</select>`) +
      field("f_name", t("name"), `<input id="f_name" autocomplete="name" maxlength="120" required>`) + field("f_firm", t("firm"), `<input id="f_firm" maxlength="160">`) +
      field("f_mobile", t("mobile"), `<input id="f_mobile" inputmode="numeric" autocomplete="tel" maxlength="14" required>`) +
      field("f_place", t("place"), `<input id="f_place" maxlength="80">`) + field("f_state", t("state"), stateSel()) +
      field("f_pin", t("pin"), `<input id="f_pin" inputmode="numeric" maxlength="6">`) + cropBoxes() + field("f_note", t("note"), `<textarea id="f_note" rows="3" maxlength="600"></textarea>`) +
      `<label class="agree"><input type="checkbox" id="f_ok"> <span>${esc(t("consent"))}</span></label><button class="btn" type="submit">${esc(t("send"))}</button>`;
    form.onsubmit = async e => {
      e.preventDefault();
      const p = { kind: $("#f_kind").value, name: $("#f_name").value.trim(), firm: $("#f_firm").value.trim(), phone: $("#f_mobile").value.replace(/\D/g, "").slice(-10), district: $("#f_place").value.trim(), state: $("#f_state").value, pin: $("#f_pin").value.trim(), crops: [...form.querySelectorAll("input[name=crop]:checked")].map(x => x.value), note: $("#f_note").value.trim(), consent: $("#f_ok").checked, campaign: campaign()?.campaign || "" };
      if (p.name.length < 2 || !/^[6-9][0-9]{9}$/.test(p.phone) || !p.consent) return result(esc(t("need")), "bad");
      const text = `Takoyama dealer enquiry\n${t("kinds")[p.kind]} · ${p.name}${p.firm ? " · " + p.firm : ""}\n${p.phone}\n${[p.district, p.state, p.pin].filter(Boolean).join(", ")}\n${p.crops.join(", ")}\n${p.note}`;
      if (!LIVE) return result(`${esc(t("offline"))}<br><a class="btn" href="${waLink(text)}">${esc(t("wa"))}</a>`);
      const btn = form.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = t("sending");
      let ok = false, msg = "";
      try {
        const r = await fetch(`${SB.url}/rest/v1/rpc/dealer_signup`, { method: "POST", headers: H, body: JSON.stringify({ p }) });
        ok = r.ok; if (!ok) { const j = await r.json().catch(() => ({})); msg = j.message || ""; }
      } catch (_) { ok = false; }
      btn.disabled = false; btn.textContent = t("send");
      if (ok) { form.reset(); result(`<b>${esc(t("dealerOk"))}</b>`, "good"); }
      else if (/already have your details/i.test(msg)) result(`<b>${esc(t("dealerOk"))}</b>`, "good");
      else result(`${msg && /already|try again|valid|agree|PIN|name/i.test(msg) ? esc(msg) + "<br>" : ""}${esc(t("fail"))}<br><a class="btn" href="${waLink(text)}">${esc(t("wa"))}</a>`, "bad");
    };
  }

  const page = document.body.dataset.page;
  const run = () => { langBar(run); if (page === "dealer") dealer(); else mela(); };
  document.documentElement.lang = L;
  run();
})();
