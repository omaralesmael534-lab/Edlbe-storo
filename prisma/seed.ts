import { PrismaClient, GameCategory, PaymentMethodCode, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding edlbe-store database...");

  // 1. Currencies
  const currencies = [
    { code: "USD", nameAr: "دولار أمريكي", nameEn: "US Dollar", nameTr: "ABD Doları", symbol: "$", rateToUsd: 1, decimals: 2, isDefault: true },
    { code: "SYP", nameAr: "ليرة سورية", nameEn: "Syrian Pound", nameTr: "Suriye Lirası", symbol: "SYP", rateToUsd: 14500, decimals: 0, isDefault: false },
    { code: "TRY", nameAr: "ليرة تركية", nameEn: "Turkish Lira", nameTr: "Türk Lirası", symbol: "₺", rateToUsd: 34.5, decimals: 2, isDefault: false },
    { code: "USDT", nameAr: "تيثر USDT", nameEn: "Tether USDT", nameTr: "Tether USDT", symbol: "USDT", rateToUsd: 1, decimals: 2, isDefault: false },
    { code: "USDC", nameAr: "يو إس دي سي USDC", nameEn: "USD Coin", nameTr: "USD Coin", symbol: "USDC", rateToUsd: 1, decimals: 2, isDefault: false },
  ];

  for (const c of currencies) {
    await prisma.currency.upsert({
      where: { code: c.code },
      update: c,
      create: c,
    });
  }

  // 2. Payment Method Configs (Admin configures real account numbers & wallets in /admin)
  const paymentMethods: Array<{
    code: PaymentMethodCode;
    nameAr: string;
    nameEn: string;
    nameTr: string;
    isEnabled: boolean;
    requiresProof: boolean;
    instructionsAr: string;
    instructionsEn: string;
    instructionsTr: string;
    accountDetails: Record<string, string>;
  }> = [
    {
      code: "SHAM_CASH",
      nameAr: "شام كاش (Sham Cash)",
      nameEn: "Sham Cash",
      nameTr: "Sham Cash",
      isEnabled: true,
      requiresProof: true,
      instructionsAr: "قم بالتحويل إلى رقم حساب شام كاش الموضح أدناه، ثم ارفع صورة إشعار التحويل ليتم التحقق والاعتماد.",
      instructionsEn: "Transfer to the Sham Cash account below and upload the transfer receipt screenshot for verification.",
      instructionsTr: "Aşağıdaki Sham Cash hesabına transfer yapın ve doğrulama için dekont görselini yükleyin.",
      accountDetails: { accountNumber: "CONFIGURE_IN_ADMIN", accountName: "edlbe-store" },
    },
    {
      code: "SYRIATEL_CASH",
      nameAr: "سيريتل كاش (Syriatel Cash)",
      nameEn: "Syriatel Cash",
      nameTr: "Syriatel Cash",
      isEnabled: true,
      requiresProof: true,
      instructionsAr: "حوّل المبلغ المطلوب عبر سيريتل كاش إلى الرقم المعتمد وأرفق صورة الإيصال ورقم العملية.",
      instructionsEn: "Send the exact amount via Syriatel Cash and attach your receipt screenshot and transaction reference.",
      instructionsTr: "Syriatel Cash ile tutarı gönderin, dekont ve işlem numarasını ekleyin.",
      accountDetails: { merchantCode: "CONFIGURE_IN_ADMIN", phoneNumber: "CONFIGURE_IN_ADMIN" },
    },
    {
      code: "MTN_CASH",
      nameAr: "MTN كاش",
      nameEn: "MTN Cash",
      nameTr: "MTN Cash",
      isEnabled: false,
      requiresProof: true,
      instructionsAr: "وسيلة دفع MTN Cash — فعّلها وأضف بيانات الحساب من لوحة التحكم عند التوفر.",
      instructionsEn: "MTN Cash — enable and configure merchant details in the Admin Dashboard.",
      instructionsTr: "MTN Cash — yönetici panelinden etkinleştirin ve hesap bilgilerini ekleyin.",
      accountDetails: { phoneNumber: "CONFIGURE_IN_ADMIN" },
    },
    {
      code: "BANK_TRANSFER",
      nameAr: "التحويل المصرفي",
      nameEn: "Bank Transfer",
      nameTr: "Banka Havalesi",
      isEnabled: true,
      requiresProof: true,
      instructionsAr: "حوّل المبلغ إلى الحساب البنكي المعتمد وأرفق إشعار التحويل البنكي.",
      instructionsEn: "Transfer to our configured bank account and upload the bank transfer receipt.",
      instructionsTr: "Banka hesabımıza havale yapın ve dekontu yükleyin.",
      accountDetails: { bankName: "CONFIGURE_IN_ADMIN", iban: "CONFIGURE_IN_ADMIN" },
    },
    {
      code: "SYRIAN_EWALLET",
      nameAr: "محافظ إلكترونية سورية",
      nameEn: "Syrian E-Wallets",
      nameTr: "Suriye E-Cüzdanları",
      isEnabled: true,
      requiresProof: true,
      instructionsAr: "اختر المحفظة الإلكترونية المعتمدة وأرفق صورة إثبات الدفع.",
      instructionsEn: "Transfer using supported Syrian e-wallets and upload proof.",
      instructionsTr: "Desteklenen Suriye e-cüzdanları ile ödeme yapıp dekont yükleyin.",
      accountDetails: { walletName: "CONFIGURE_IN_ADMIN", walletId: "CONFIGURE_IN_ADMIN" },
    },
    {
      code: "USDT_CRYPTO",
      nameAr: "عملة USDT الرقمية (تحقق بلوكشين مباشر)",
      nameEn: "USDT (Direct Blockchain Verification)",
      nameTr: "USDT (Doğrudan Blokzincir Doğrulaması)",
      isEnabled: true,
      requiresProof: false,
      instructionsAr: "أرسل المبلغ الدقيق بعملة USDT على الشبكة المختارة. يتم التحقق تلقائياً عبر البلوكشين دون الحاجة لصور.",
      instructionsEn: "Send exact USDT amount on the selected network. Verified automatically on-chain.",
      instructionsTr: "Seçilen ağ üzerinden tam USDT tutarını gönderin. Blokzincir üzerinden otomatik doğrulanır.",
      accountDetails: { mode: "NON_CUSTODIAL_DIRECT" },
    },
    {
      code: "USDC_CRYPTO",
      nameAr: "عملة USDC الرقمية (تحقق بلوكشين مباشر)",
      nameEn: "USDC (Direct Blockchain Verification)",
      nameTr: "USDC (Doğrudan Blokzincir Doğrulaması)",
      isEnabled: true,
      requiresProof: false,
      instructionsAr: "أرسل المبلغ الدقيق بعملة USDC على الشبكة المختارة. يتم التحقق تلقائياً عبر البلوكشين.",
      instructionsEn: "Send exact USDC amount on the selected network. Verified automatically on-chain.",
      instructionsTr: "Seçilen ağ üzerinden tam USDC tutarını gönderin. Blokzincir üzerinden otomatik doğrulanır.",
      accountDetails: { mode: "NON_CUSTODIAL_DIRECT" },
    },
    {
      code: "INTERNAL_WALLET",
      nameAr: "المحفظة الداخلية في edlbe-store",
      nameEn: "edlbe-store Internal Wallet",
      nameTr: "edlbe-store Dahili Cüzdan",
      isEnabled: true,
      requiresProof: false,
      instructionsAr: "دفع فوري من رصيد محفظتك الداخلية.",
      instructionsEn: "Instant payment from your internal edlbe-store wallet balance.",
      instructionsTr: "Dahili edlbe-store cüzdan bakiyenizle anında ödeme.",
      accountDetails: { instant: "true" },
    },
  ];

  for (const pm of paymentMethods) {
    await prisma.paymentMethodConfig.upsert({
      where: { code: pm.code },
      update: pm,
      create: pm,
    });
  }

  // 3. Games with Uploaded Images + Game-Specific Servers + Complete Packages
  const gamesSeed = [
    {
      slug: "pubg-mobile",
      category: GameCategory.MOBILE_TOPUP,
      nameAr: "ببجي موبايل",
      nameEn: "PUBG Mobile",
      nameTr: "PUBG Mobile",
      imageUrl: "/images/games/pubg-mobile.jpg",
      pkgImage: "/images/packages/pubg-uc.png",
      unit: "UC",
      executionTime: "30 - 90 ثانية",
      requiresServer: true,
      isBestSeller: true,
      isMostToppedUp: true,
      isFeatured: true,
      sortOrder: 1,
      descriptionAr: "شحن شدات ببجي موبايل (UC) رسمياً وفورياً عبر معرّف اللاعب لجميع السيرفرات العالمية.",
      descriptionEn: "Official instant PUBG Mobile UC top-up via Player ID for Global, KR/JP, and TW servers.",
      descriptionTr: "Global, KR/JP ve TW sunucuları için Oyuncu ID ile anında resmi PUBG Mobile UC yükleme.",
      instructionsAr: "افتح اللعبة > اضغط على صورتك الشخصية أعلى اليسار > انسخ Player ID (أرقام فقط) واختر السيرفر الصحيح.",
      instructionsEn: "Open PUBG Mobile > Tap your avatar > Copy your numeric Player ID and choose the matching server.",
      instructionsTr: "Oyunu açın > Profilinize dokunun > Oyuncu ID numaranızı kopyalayın ve sunucuyu seçin.",
      servers: [
        { code: "GLOBAL", nameAr: "السيرفر العالمي (Global)", nameEn: "Global Server", nameTr: "Global Sunucu", region: "GLOBAL" },
        { code: "KR_JP", nameAr: "الكوري / الياباني (KR/JP)", nameEn: "Korea / Japan", nameTr: "Kore / Japonya", region: "ASIA" },
        { code: "TW", nameAr: "التايواني (TW)", nameEn: "Taiwan", nameTr: "Tayvan", region: "ASIA" },
      ],
      packages: [
        { amount: 60, cost: 0.88, hot: false },
        { amount: 325, cost: 4.45, hot: true },
        { amount: 660, cost: 8.90, hot: true },
        { amount: 1800, cost: 22.50, hot: false },
        { amount: 3850, cost: 44.80, hot: true },
        { amount: 8100, cost: 89.00, hot: false },
      ],
    },
    {
      slug: "free-fire",
      category: GameCategory.MOBILE_TOPUP,
      nameAr: "فري فاير",
      nameEn: "Free Fire",
      nameTr: "Free Fire",
      imageUrl: "/images/games/free-fire.jpg",
      pkgImage: "/images/packages/free-fire-diamonds.png",
      unit: "Diamonds",
      executionTime: "30 - 90 ثانية",
      requiresServer: true,
      isBestSeller: true,
      isMostToppedUp: true,
      isFeatured: true,
      sortOrder: 2,
      descriptionAr: "شحن جواهر فري فاير مباشرة عبر ID اللاعب لسيرفر الشرق الأوسط والسيرفر العالمي.",
      descriptionEn: "Instant Free Fire Diamonds top-up via Player ID for MENA and Global regions.",
      descriptionTr: "MENA ve Global bölgeleri için Oyuncu ID ile anında Free Fire Elmas yükleme.",
      instructionsAr: "انسخ الـ ID من ملفك الشخصي داخل فري فاير وتأكد من اختيار سيرفر الشرق الأوسط أو العالمي.",
      instructionsEn: "Copy your UID from your Free Fire profile and select MENA or Global server.",
      instructionsTr: "Free Fire profilinizden UID'nizi kopyalayın ve uygun sunucuyu seçin.",
      servers: [
        { code: "MENA", nameAr: "سيرفر الشرق الأوسط (MENA)", nameEn: "Middle East & North Africa", nameTr: "Orta Doğu (MENA)", region: "MENA" },
        { code: "GLOBAL", nameAr: "السيرفر العالمي (Global)", nameEn: "Global", nameTr: "Global", region: "GLOBAL" },
      ],
      packages: [
        { amount: 100, cost: 0.92, hot: false },
        { amount: 310, cost: 2.75, hot: true },
        { amount: 520, cost: 4.55, hot: true },
        { amount: 1060, cost: 9.10, hot: false },
        { amount: 2180, cost: 18.20, hot: true },
        { amount: 5600, cost: 45.00, hot: false },
      ],
    },
    {
      slug: "mobile-legends",
      category: GameCategory.MOBILE_TOPUP,
      nameAr: "موبايل ليجندز",
      nameEn: "Mobile Legends: Bang Bang",
      nameTr: "Mobile Legends: Bang Bang",
      imageUrl: "/images/games/mobile-legends.jpg",
      pkgImage: "/images/packages/mlbb-diamonds.png",
      unit: "Diamonds",
      executionTime: "30 - 120 ثانية",
      requiresServer: true,
      playerIdLabelAr: "معرّف اللاعب + Zone ID",
      playerIdLabelEn: "User ID & Zone ID",
      playerIdLabelTr: "Kullanıcı ID & Zone ID",
      isBestSeller: true,
      isMostToppedUp: true,
      isFeatured: true,
      sortOrder: 3,
      descriptionAr: "شحن ألماس Mobile Legends: Bang Bang عبر User ID و Zone ID بسرعة فائقة.",
      descriptionEn: "Fast Mobile Legends Diamonds recharge using User ID and Zone ID.",
      descriptionTr: "Kullanıcı ID ve Zone ID ile hızlı Mobile Legends Elmas yükleme.",
      instructionsAr: "أدخل User ID متبوعاً بـ Zone ID الموجود بين قوسين في ملفك الشخصي (مثال: 12345678 (1234)).",
      instructionsEn: "Enter your User ID and 4-digit Zone ID shown in parentheses on your profile.",
      instructionsTr: "Profilinizde parantez içinde görünen Kullanıcı ID ve Zone ID'yi girin.",
      servers: [
        { code: "GLOBAL", nameAr: "العالمي (Global)", nameEn: "Global", nameTr: "Global", region: "GLOBAL" },
        { code: "TR", nameAr: "تركيا (Turkey)", nameEn: "Turkey", nameTr: "Türkiye", region: "TR" },
        { code: "SEA", nameAr: "جنوب شرق آسيا (SEA)", nameEn: "Southeast Asia", nameTr: "Güneydoğu Asya", region: "SEA" },
      ],
      packages: [
        { amount: 86, cost: 1.35, hot: false },
        { amount: 172, cost: 2.65, hot: true },
        { amount: 257, cost: 3.95, hot: false },
        { amount: 706, cost: 10.50, hot: true },
        { amount: 2195, cost: 31.80, hot: false },
        { amount: 3688, cost: 52.50, hot: false },
      ],
    },
    {
      slug: "call-of-duty-mobile",
      category: GameCategory.MOBILE_TOPUP,
      nameAr: "كول أوف ديوتي موبايل",
      nameEn: "Call of Duty Mobile",
      nameTr: "Call of Duty Mobile",
      imageUrl: "/images/games/cod-mobile.jpg",
      pkgImage: "/images/packages/cod-cp.png",
      unit: "CP",
      executionTime: "1 - 3 دقائق",
      requiresServer: true,
      isBestSeller: true,
      isMostToppedUp: false,
      isFeatured: true,
      sortOrder: 4,
      descriptionAr: "شحن نقاط Call of Duty Mobile (CP) بشكل رسمي ومباشر.",
      descriptionEn: "Official Call of Duty Mobile CP points top-up.",
      descriptionTr: "Resmi Call of Duty Mobile CP puan yükleme.",
      instructionsAr: "أدخل OpenID / UID الخاص بحسابك واختر السيرفر المناسب (Global أو Garena).",
      instructionsEn: "Provide your COD Mobile UID / OpenID and select Global or Garena.",
      instructionsTr: "COD Mobile UID / OpenID bilginizi girin ve sunucu seçin.",
      servers: [
        { code: "GLOBAL", nameAr: "العالمي (Activision Global)", nameEn: "Global", nameTr: "Global", region: "GLOBAL" },
        { code: "GARENA", nameAr: "سيرفر جارينا (Garena)", nameEn: "Garena", nameTr: "Garena", region: "SEA" },
      ],
      packages: [
        { amount: 80, cost: 0.95, hot: false },
        { amount: 420, cost: 4.70, hot: true },
        { amount: 880, cost: 9.40, hot: true },
        { amount: 2400, cost: 23.50, hot: false },
        { amount: 5000, cost: 46.50, hot: false },
        { amount: 10800, cost: 93.00, hot: false },
      ],
    },
    {
      slug: "efootball",
      category: GameCategory.MOBILE_TOPUP,
      nameAr: "إي فوتبول (eFootball PES)",
      nameEn: "eFootball",
      nameTr: "eFootball",
      imageUrl: "/images/games/efootball.jpg",
      pkgImage: "/images/packages/efootball-coins.png",
      unit: "Coins",
      executionTime: "2 - 5 دقائق",
      requiresServer: true,
      isBestSeller: false,
      isMostToppedUp: true,
      isFeatured: true,
      sortOrder: 5,
      descriptionAr: "شحن كوينز eFootball الرسمية لحسابات الموبايل والمنصات.",
      descriptionEn: "Official eFootball Coins top-up for mobile & cross-platform accounts.",
      descriptionTr: "Mobil ve diğer platformlar için resmi eFootball Coins yükleme.",
      instructionsAr: "أدخل معرّف المستخدم (User ID) الخاص بـ Konami eFootball واختر المنصة.",
      instructionsEn: "Enter your eFootball User ID and select your platform.",
      instructionsTr: "eFootball Kullanıcı ID'nizi girin ve platformu seçin.",
      servers: [
        { code: "MOBILE_GLOBAL", nameAr: "موبايل العالمي (Android / iOS)", nameEn: "Mobile Global", nameTr: "Mobil Global", region: "GLOBAL" },
        { code: "CONSOLE_PC", nameAr: "كونسول و PC", nameEn: "Console & PC", nameTr: "Konsol & PC", region: "GLOBAL" },
      ],
      packages: [
        { amount: 130, cost: 1.05, hot: false },
        { amount: 550, cost: 4.60, hot: true },
        { amount: 1040, cost: 8.80, hot: true },
        { amount: 2130, cost: 17.50, hot: false },
        { amount: 5700, cost: 43.90, hot: false },
        { amount: 12800, cost: 92.00, hot: false },
      ],
    },
    {
      slug: "ea-sports-fc-mobile",
      category: GameCategory.MOBILE_TOPUP,
      nameAr: "EA SPORTS FC موبايل",
      nameEn: "EA SPORTS FC Mobile",
      nameTr: "EA SPORTS FC Mobile",
      imageUrl: "/images/games/fc-mobile.jpg",
      pkgImage: "/images/packages/fc-points.png",
      unit: "FC Points",
      executionTime: "1 - 4 دقائق",
      requiresServer: true,
      isBestSeller: false,
      isMostToppedUp: true,
      isFeatured: true,
      sortOrder: 6,
      descriptionAr: "شحن نقاط FC Points الرسمية للعبة EA SPORTS FC Mobile.",
      descriptionEn: "Official FC Points top-up for EA SPORTS FC Mobile.",
      descriptionTr: "EA SPORTS FC Mobile için resmi FC Points yükleme.",
      instructionsAr: "انسخ User ID من الإعدادات داخل لعبة FC Mobile.",
      instructionsEn: "Copy your User ID from in-game Settings in FC Mobile.",
      instructionsTr: "FC Mobile oyun içi Ayarlar bölümünden Kullanıcı ID'nizi kopyalayın.",
      servers: [
        { code: "GLOBAL", nameAr: "السيرفر العالمي (Global)", nameEn: "Global", nameTr: "Global", region: "GLOBAL" },
      ],
      packages: [
        { amount: 100, cost: 0.95, hot: false },
        { amount: 520, cost: 4.65, hot: true },
        { amount: 1070, cost: 9.20, hot: true },
        { amount: 2200, cost: 18.40, hot: false },
        { amount: 5750, cost: 45.90, hot: false },
        { amount: 12000, cost: 91.50, hot: false },
      ],
    },
    {
      slug: "clash-of-clans",
      category: GameCategory.MOBILE_TOPUP,
      nameAr: "كلاش أوف كلانس",
      nameEn: "Clash of Clans",
      nameTr: "Clash of Clans",
      imageUrl: "/images/games/clash-of-clans.jpg",
      pkgImage: "/images/packages/coc-gems.png",
      unit: "Gems",
      executionTime: "1 - 3 دقائق",
      requiresServer: true,
      playerIdLabelAr: "Player Tag (مثال: #ABC123)",
      playerIdLabelEn: "Player Tag (e.g. #ABC123)",
      playerIdLabelTr: "Oyuncu Etiketi (örn: #ABC123)",
      isBestSeller: false,
      isMostToppedUp: false,
      isFeatured: true,
      sortOrder: 7,
      descriptionAr: "شحن جواهر Clash of Clans الرسمية عبر Player Tag فقط.",
      descriptionEn: "Official Clash of Clans Gems top-up using Player Tag.",
      descriptionTr: "Oyuncu Etiketi ile resmi Clash of Clans Taş yükleme.",
      instructionsAr: "افتح ملفك الشخصي في كلاش أوف كلانس وانسخ الـ Player Tag مع علامة #.",
      instructionsEn: "Open your profile in Clash of Clans and copy your Player Tag starting with #.",
      instructionsTr: "Profilinizden # ile başlayan Oyuncu Etiketinizi kopyalayın.",
      servers: [
        { code: "SUPERCELL_GLOBAL", nameAr: "سيرفر Supercell العالمي", nameEn: "Supercell Global", nameTr: "Supercell Global", region: "GLOBAL" },
      ],
      packages: [
        { amount: 80, cost: 0.95, hot: false },
        { amount: 500, cost: 4.70, hot: true },
        { amount: 1200, cost: 9.40, hot: false },
        { amount: 2500, cost: 18.80, hot: true },
        { amount: 6500, cost: 46.50, hot: false },
        { amount: 14000, cost: 93.00, hot: false },
      ],
    },
    {
      slug: "jawaker",
      category: GameCategory.MOBILE_TOPUP,
      nameAr: "جواكر (Jawaker)",
      nameEn: "Jawaker",
      nameTr: "Jawaker",
      imageUrl: "/images/games/jawaker.jpg",
      pkgImage: "/images/packages/jawaker-tokens.png",
      unit: "Tokens",
      executionTime: "30 - 60 ثانية",
      requiresServer: true,
      playerIdLabelAr: "رقم اللاعب في جواكر (Player Number)",
      playerIdLabelEn: "Jawaker Player Number",
      playerIdLabelTr: "Jawaker Oyuncu Numarası",
      isBestSeller: true,
      isMostToppedUp: true,
      isFeatured: true,
      sortOrder: 8,
      descriptionAr: "شحن توكنز جواكر (Jawaker Tokens) فورياً عبر رقم اللاعب.",
      descriptionEn: "Instant Jawaker Tokens recharge directly via Player Number.",
      descriptionTr: "Oyuncu Numarası ile anında Jawaker Token yükleme.",
      instructionsAr: "افتح تطبيق جواكر > الملف الشخصي > انسخ رقم اللاعب بدقة.",
      instructionsEn: "Open Jawaker > Profile > Copy your exact Player Number.",
      instructionsTr: "Jawaker > Profil bölümünden Oyuncu Numaranızı kopyalayın.",
      servers: [
        { code: "GLOBAL", nameAr: "جواكر العالمي", nameEn: "Jawaker Global", nameTr: "Jawaker Global", region: "MENA" },
      ],
      packages: [
        { amount: 1500, cost: 0.90, hot: false },
        { amount: 5000, cost: 2.85, hot: true },
        { amount: 15000, cost: 8.20, hot: true },
        { amount: 45000, cost: 23.50, hot: false },
        { amount: 100000, cost: 49.00, hot: true },
      ],
    },
  ];

  // Additional Popular Global Games & Digital Cards (with clean SVG/package fallback)
  const extraGames = [
    { slug: "valorant", category: GameCategory.PC_TOPUP, nameAr: "فالورانت (Valorant)", nameEn: "Valorant", nameTr: "Valorant", unit: "VP", servers: [{ code: "TR", nameAr: "تركيا (TR)", nameEn: "Turkey", nameTr: "Türkiye", region: "TR" }, { code: "EU", nameAr: "أوروبا (EU)", nameEn: "Europe", nameTr: "Avrupa", region: "EU" }, { code: "NA", nameAr: "أمريكا الشمالية", nameEn: "North America", nameTr: "Kuzey Amerika", region: "NA" }], packages: [{ amount: 475, cost: 4.50 }, { amount: 1000, cost: 9.20 }, { amount: 2050, cost: 18.40 }, { amount: 5350, cost: 46.00 }] },
    { slug: "league-of-legends", category: GameCategory.PC_TOPUP, nameAr: "ليغ أوف ليجيندز", nameEn: "League of Legends", nameTr: "League of Legends", unit: "RP", servers: [{ code: "TR", nameAr: "تركيا (TR)", nameEn: "Turkey", nameTr: "Türkiye", region: "TR" }, { code: "EUW", nameAr: "أوروبا الغربية (EUW)", nameEn: "EU West", nameTr: "AB Batı", region: "EU" }], packages: [{ amount: 575, cost: 4.60 }, { amount: 1380, cost: 9.80 }, { amount: 2800, cost: 19.50 }, { amount: 6500, cost: 45.00 }] },
    { slug: "genshin-impact", category: GameCategory.MOBILE_TOPUP, nameAr: "جينشين إمباكت", nameEn: "Genshin Impact", nameTr: "Genshin Impact", unit: "Genesis Crystals", servers: [{ code: "EUROPE", nameAr: "أوروبا (Europe)", nameEn: "Europe", nameTr: "Avrupa", region: "EU" }, { code: "ASIA", nameAr: "آسيا (Asia)", nameEn: "Asia", nameTr: "Asya", region: "ASIA" }, { code: "AMERICA", nameAr: "أمريكا (America)", nameEn: "America", nameTr: "Amerika", region: "NA" }], packages: [{ amount: 60, cost: 0.90 }, { amount: 300, cost: 4.50 }, { amount: 980, cost: 13.80 }, { amount: 3280, cost: 44.00 }, { amount: 6480, cost: 87.00 }] },
    { slug: "honkai-star-rail", category: GameCategory.MOBILE_TOPUP, nameAr: "هونكاي: ستار ريل", nameEn: "Honkai: Star Rail", nameTr: "Honkai: Star Rail", unit: "Oneiric Shards", servers: [{ code: "EUROPE", nameAr: "أوروبا", nameEn: "Europe", nameTr: "Avrupa", region: "EU" }, { code: "ASIA", nameAr: "آسيا", nameEn: "Asia", nameTr: "Asya", region: "ASIA" }], packages: [{ amount: 60, cost: 0.90 }, { amount: 300, cost: 4.50 }, { amount: 980, cost: 13.80 }, { amount: 6480, cost: 87.00 }] },
    { slug: "brawl-stars", category: GameCategory.MOBILE_TOPUP, nameAr: "براول ستارز", nameEn: "Brawl Stars", nameTr: "Brawl Stars", unit: "Gems", servers: [{ code: "GLOBAL", nameAr: "العالمي", nameEn: "Global", nameTr: "Global", region: "GLOBAL" }], packages: [{ amount: 30, cost: 1.85 }, { amount: 80, cost: 4.60 }, { amount: 170, cost: 9.30 }, { amount: 360, cost: 18.60 }] },
    { slug: "clash-royale", category: GameCategory.MOBILE_TOPUP, nameAr: "كلاش رويال", nameEn: "Clash Royale", nameTr: "Clash Royale", unit: "Gems", servers: [{ code: "GLOBAL", nameAr: "العالمي", nameEn: "Global", nameTr: "Global", region: "GLOBAL" }], packages: [{ amount: 80, cost: 0.95 }, { amount: 500, cost: 4.70 }, { amount: 1200, cost: 9.40 }, { amount: 2500, cost: 18.80 }] },
    { slug: "fortnite", category: GameCategory.DIGITAL_CARD, nameAr: "فورتنايت (V-Bucks)", nameEn: "Fortnite", nameTr: "Fortnite", unit: "V-Bucks", servers: [{ code: "GLOBAL", nameAr: "حساب Epic العالمي", nameEn: "Epic Global", nameTr: "Epic Global", region: "GLOBAL" }], packages: [{ amount: 1000, cost: 8.50 }, { amount: 2800, cost: 21.50 }, { amount: 5000, cost: 35.00 }, { amount: 13500, cost: 84.00 }] },
    { slug: "roblox", category: GameCategory.DIGITAL_CARD, nameAr: "روبلوكس (Robux)", nameEn: "Roblox", nameTr: "Roblox", unit: "Robux", servers: [{ code: "GLOBAL", nameAr: "بطاقة رقمية عالمية", nameEn: "Global Gift Card", nameTr: "Global Dijital Kart", region: "GLOBAL" }], packages: [{ amount: 400, cost: 4.80 }, { amount: 800, cost: 9.50 }, { amount: 1700, cost: 19.00 }, { amount: 4500, cost: 47.00 }] },
  ];

  for (const g of gamesSeed) {
    const game = await prisma.game.upsert({
      where: { slug: g.slug },
      update: {
        nameAr: g.nameAr,
        nameEn: g.nameEn,
        nameTr: g.nameTr,
        imageUrl: g.imageUrl,
        isBestSeller: g.isBestSeller,
        isMostToppedUp: g.isMostToppedUp,
        isFeatured: g.isFeatured,
        sortOrder: g.sortOrder,
      },
      create: {
        slug: g.slug,
        category: g.category,
        nameAr: g.nameAr,
        nameEn: g.nameEn,
        nameTr: g.nameTr,
        imageUrl: g.imageUrl,
        logoUrl: g.imageUrl,
        descriptionAr: g.descriptionAr,
        descriptionEn: g.descriptionEn,
        descriptionTr: g.descriptionTr,
        instructionsAr: g.instructionsAr,
        instructionsEn: g.instructionsEn,
        instructionsTr: g.instructionsTr,
        executionTime: g.executionTime,
        requiresServer: g.requiresServer,
        playerIdLabelAr: g.playerIdLabelAr ?? "معرّف اللاعب (Player ID)",
        playerIdLabelEn: g.playerIdLabelEn ?? "Player ID",
        playerIdLabelTr: g.playerIdLabelTr ?? "Oyuncu ID",
        isBestSeller: g.isBestSeller,
        isMostToppedUp: g.isMostToppedUp,
        isFeatured: g.isFeatured,
        sortOrder: g.sortOrder,
      },
    });

    for (let i = 0; i < g.servers.length; i++) {
      const s = g.servers[i];
      await prisma.gameServer.upsert({
        where: { gameId_code: { gameId: game.id, code: s.code } },
        update: { nameAr: s.nameAr, nameEn: s.nameEn, nameTr: s.nameTr, region: s.region, sortOrder: i + 1 },
        create: { gameId: game.id, code: s.code, nameAr: s.nameAr, nameEn: s.nameEn, nameTr: s.nameTr, region: s.region, sortOrder: i + 1 },
      });
    }

    const existingPkgs = await prisma.package.count({ where: { gameId: game.id } });
    if (existingPkgs === 0) {
      for (let i = 0; i < g.packages.length; i++) {
        const p = g.packages[i];
        await prisma.package.create({
          data: {
            gameId: game.id,
            nameAr: `${p.amount} ${g.unit}`,
            nameEn: `${p.amount} ${g.unit}`,
            nameTr: `${p.amount} ${g.unit}`,
            amount: p.amount,
            unit: g.unit,
            imageUrl: g.pkgImage,
            baseCostUsd: p.cost,
            isHotOffer: p.hot,
            sortOrder: i + 1,
          },
        });
      }
    }
  }

  for (let idx = 0; idx < extraGames.length; idx++) {
    const eg = extraGames[idx];
    const game = await prisma.game.upsert({
      where: { slug: eg.slug },
      update: { nameAr: eg.nameAr, nameEn: eg.nameEn, nameTr: eg.nameTr },
      create: {
        slug: eg.slug,
        category: eg.category,
        nameAr: eg.nameAr,
        nameEn: eg.nameEn,
        nameTr: eg.nameTr,
        imageUrl: "/images/store-bg.png",
        descriptionAr: `شحن ${eg.nameAr} الرسمي والفوري عبر edlbe-store.`,
        descriptionEn: `Official instant ${eg.nameEn} top-up on edlbe-store.`,
        descriptionTr: `edlbe-store üzerinden resmi anında ${eg.nameTr} yükleme.`,
        instructionsAr: "أدخل المعرّف الصحيح واختر السيرفر أو المنطقة المطلوبة.",
        instructionsEn: "Enter your account ID and select the correct region/server.",
        instructionsTr: "Hesap ID'nizi girin ve doğru bölgeyi seçin.",
        executionTime: "1 - 5 دقائق",
        requiresServer: true,
        sortOrder: 20 + idx,
      },
    });

    for (let i = 0; i < eg.servers.length; i++) {
      const s = eg.servers[i];
      await prisma.gameServer.upsert({
        where: { gameId_code: { gameId: game.id, code: s.code } },
        update: {},
        create: { gameId: game.id, code: s.code, nameAr: s.nameAr, nameEn: s.nameEn, nameTr: s.nameTr, region: s.region, sortOrder: i + 1 },
      });
    }

    const existingPkgs = await prisma.package.count({ where: { gameId: game.id } });
    if (existingPkgs === 0) {
      for (let i = 0; i < eg.packages.length; i++) {
        const p = eg.packages[i];
        await prisma.package.create({
          data: {
            gameId: game.id,
            nameAr: `${p.amount} ${eg.unit}`,
            nameEn: `${p.amount} ${eg.unit}`,
            nameTr: `${p.amount} ${eg.unit}`,
            amount: p.amount,
            unit: eg.unit,
            imageUrl: "/images/store-bg.png",
            baseCostUsd: p.cost,
            sortOrder: i + 1,
          },
        });
      }
    }
  }

  // 4. Optional initial Super Admin. Never ship a known default password.
  const initialAdminPassword = process.env.ADMIN_INITIAL_PASSWORD;
  if (initialAdminPassword && initialAdminPassword.length >= 14) {
    const adminPasswordHash = await bcrypt.hash(initialAdminPassword, 12);
    await prisma.user.upsert({
      where: { email: "admin@edlbe-store.com" },
      update: {},
      create: {
        email: "admin@edlbe-store.com",
        name: "edlbe-store Super Admin",
        passwordHash: adminPasswordHash,
        role: UserRole.SUPER_ADMIN,
        referralCode: "EDLBE-ADMIN",
        emailVerified: true,
        wallet: { create: { balanceUsd: 0 } },
      },
    });
  } else {
    console.warn("ADMIN_INITIAL_PASSWORD is not set (or is too short); initial admin creation skipped.");
  }

  // 5. Promo Banner & FAQs
  const bannersCount = await prisma.promoBanner.count();
  if (bannersCount === 0) {
    await prisma.promoBanner.create({
      data: {
        titleAr: "شحن فوري عالمي لأشهر الألعاب — edlbe-store",
        titleEn: "Instant Global Gaming Top-Up — edlbe-store",
        titleTr: "Anında Global Oyun Yükleme — edlbe-store",
        subtitleAr: "ادفع بـ شام كاش، سيريتل كاش، أو USDT / USDC مع تحقق بلوكشين مباشر",
        subtitleEn: "Pay with Sham Cash, Syriatel Cash, or direct on-chain USDT / USDC",
        subtitleTr: "Sham Cash, Syriatel Cash veya doğrudan USDT / USDC ile ödeyin",
        imageUrl: "/images/store-bg.png",
        ctaLink: "/games",
        sortOrder: 1,
      },
    });
  }


  // 6. Merchant Non-Custodial Crypto Deposit Wallets (TRC20)
  await prisma.cryptoWalletAddress.upsert({
    where: {
      currency_network_address: {
        currency: "USDT",
        network: "TRC20",
        address: "TEkDTjGqgTJrxoXWQh5dccbjnu8DiAvpuv",
      },
    },
    update: { isActive: true, label: "Primary Merchant USDT (TRC20)" },
    create: {
      currency: "USDT",
      network: "TRC20",
      address: "TEkDTjGqgTJrxoXWQh5dccbjnu8DiAvpuv",
      label: "Primary Merchant USDT (TRC20)",
      minConfirmations: 19,
      isActive: true,
    },
  });

  const usdcWallets = [
    { network: "BEP20" as const, address: "0xC971E869FfB6aB28479d6a3BC8dFBb33583BA89f", label: "Primary Merchant USDC (BEP20)", minConfirmations: 15 },
    { network: "ERC20" as const, address: "0xC971E869FfB6aB28479d6a3BC8dFBb33583BA89f", label: "Primary Merchant USDC (ERC20)", minConfirmations: 12 },
    { network: "SOLANA" as const, address: "4nSQMX54jPpFFJ2hZSJvj6bWnp558RH6HFdvtmUidw", label: "Primary Merchant USDC (Solana)", minConfirmations: 32 },
  ];
  for (const w of usdcWallets) {
    await prisma.cryptoWalletAddress.upsert({
      where: {
        currency_network_address: {
          currency: "USDC",
          network: w.network,
          address: w.address,
        },
      },
      update: { isActive: true, label: w.label, minConfirmations: w.minConfirmations },
      create: {
        currency: "USDC",
        network: w.network,
        address: w.address,
        label: w.label,
        minConfirmations: w.minConfirmations,
        isActive: true,
      },
    });
  }

  // 7. MooGold Supplier Adapter (Configure Partner ID & Secret Key in /admin)
  await prisma.supplier.upsert({
    where: { name: "MooGold" },
    update: { baseUrl: "https://moogold.com/wp-json/v1/api", adapterType: "MOOGOLD" },
    create: {
      name: "MooGold",
      adapterType: "MOOGOLD",
      baseUrl: "https://moogold.com/wp-json/v1/api",
      priority: 1,
      isEnabled: false,
      healthStatus: "AWAITING_CREDENTIALS",
    },
  });

  console.log("Seeding completed.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
