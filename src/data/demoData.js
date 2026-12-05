import { generateId } from '../utils/helpers.js';

const toLocalDateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatLocalMonth = (year, monthIndex) => {
  const d = new Date(year, monthIndex, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const uid1 = 'u_demo_andi';
const uid2 = 'u_demo_sari';
const uid3 = 'u_demo_budi';
const uid4 = 'u_demo_rina';
const gid = 'g_demo_project';

// Deterministic PRNG so demo data is varied yet repeatable
const createSeededRandom = (seed = 202612) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

const EXPENSE_TEMPLATES = [
  { catId: 'sys_1', desc: 'Belanja bahan makanan mingguan', min: 185000, max: 420000 },
  { catId: 'sys_1', desc: 'Makan siang bersama', min: 95000, max: 240000 },
  { catId: 'sys_1', desc: 'Kopi & camilan sore', min: 45000, max: 115000 },
  { catId: 'sys_1', desc: 'Pesan antar makan malam', min: 75000, max: 185000 },
  { catId: 'sys_2', desc: 'Isi BBM & tol dalam kota', min: 120000, max: 320000 },
  { catId: 'sys_2', desc: 'Transportasi online & parkir', min: 35000, max: 110000 },
  { catId: 'sys_2', desc: 'Servis ringan kendaraan', min: 180000, max: 450000 },
  { catId: 'sys_4', desc: 'Token listrik & tagihan air', min: 420000, max: 780000 },
  { catId: 'sys_4', desc: 'Internet fiber & paket data', min: 350000, max: 520000 },
  { catId: 'sys_3', desc: 'Perlengkapan kerja & rumah', min: 150000, max: 650000 },
  { catId: 'sys_3', desc: 'Belanja kebutuhan pribadi', min: 125000, max: 480000 },
  { catId: 'cat_home', desc: 'Kebutuhan rumah tangga & kebersihan', min: 140000, max: 390000 },
  { catId: 'cat_home', desc: 'Iuran lingkungan & keamanan', min: 150000, max: 250000 },
  { catId: 'sys_6', desc: 'Vitamin & obat apotek', min: 85000, max: 260000 },
  { catId: 'sys_6', desc: 'Cek kesehatan rutin', min: 220000, max: 550000 },
  { catId: 'sys_5', desc: 'Nonton bioskop & makan akhir pekan', min: 160000, max: 420000 },
  { catId: 'sys_5', desc: 'Langganan streaming & musik', min: 89000, max: 189000 },
  { catId: 'sys_7', desc: 'Kursus online & buku referensi', min: 145000, max: 490000 },
];

export const createDemoData = () => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const rand = createSeededRandom(20261206);

  const daysAgoKey = (daysAgo) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    return toLocalDateKey(d);
  };

  const daysAheadKey = (daysAhead) => {
    const d = new Date(now);
    d.setDate(d.getDate() + daysAhead);
    return toLocalDateKey(d);
  };

  const users = [
    { id: uid1, email: 'andi@demo.com', name: 'Andi Pratama', avatar_url: null, phone: '08123456789', created_at: daysAgoKey(180) },
    { id: uid2, email: 'sari@demo.com', name: 'Sari Wulandari', avatar_url: null, phone: '08234567890', created_at: daysAgoKey(175) },
    { id: uid3, email: 'budi@demo.com', name: 'Budi Santoso', avatar_url: null, phone: '08345678901', created_at: daysAgoKey(170) },
    { id: uid4, email: 'rina@demo.com', name: 'Rina Kusuma', avatar_url: null, phone: '08456789012', created_at: daysAgoKey(165) },
  ];

  const groups = [
    {
      id: gid,
      name: 'Dompet Keluarga & Tim',
      description: 'Simulasi keuangan kolaborasi 6 bulan',
      currency: 'IDR',
      invite_code: 'DEMO26',
      created_by: uid1,
      created_at: daysAgoKey(180),
      storage_mode: 'local',
    },
  ];

  const members = [
    { id: 'mem_andi', group_id: gid, user_id: uid1, role: 'owner', nickname: 'Andi', is_active: true, joined_at: daysAgoKey(180) },
    { id: 'mem_sari', group_id: gid, user_id: uid2, role: 'admin', nickname: 'Sari', is_active: true, joined_at: daysAgoKey(175) },
    { id: 'mem_budi', group_id: gid, user_id: uid3, role: 'member', nickname: 'Budi', is_active: true, joined_at: daysAgoKey(170) },
    { id: 'mem_rina', group_id: gid, user_id: uid4, role: 'member', nickname: 'Rina', is_active: true, joined_at: daysAgoKey(165) },
  ];

  // Hanya kategori kustom di luar SYSTEM_CATEGORIES (sys_1..sys_10)
  const categories = [
    { id: 'cat_home', group_id: gid, name: 'Rumah Tangga', icon: '🏠', color: '#d946ef', type: 'expense', sort_order: 1, is_system: false, is_deleted: false, is_active: true },
  ];

  const wallets = [
    { id: 'w_bca', group_id: gid, name: 'Bank BCA', type: 'bank', icon: '🏦', initial_balance: 12000000, is_deleted: false, created_at: daysAgoKey(180) },
    { id: 'w_cash', group_id: gid, name: 'Tunai / Kas', type: 'cash', icon: '💵', initial_balance: 2500000, is_deleted: false, created_at: daysAgoKey(180) },
    { id: 'w_gopay', group_id: gid, name: 'GoPay / E-Wallet', type: 'ewallet', icon: '📱', initial_balance: 1500000, is_deleted: false, created_at: daysAgoKey(180) },
  ];

  const memberWeights = [uid1, uid1, uid2, uid2, uid3, uid4];
  const walletForCategory = (catId) => {
    if (catId === 'sys_8' || catId === 'sys_9' || catId === 'sys_10' || catId === 'sys_4') return 'w_bca';
    if (catId === 'sys_2' || catId === 'sys_5') return 'w_gopay';
    if (catId === 'cat_home') return 'w_cash';
    return rand() > 0.45 ? 'w_bca' : 'w_gopay';
  };
  // Vary monthly spending multipliers across 6 months (offset 5 = oldest, offset 0 = current)
  const monthSpendingFactors = {
    5: 0.92,
    4: 1.05,
    3: 0.80, // high-saving month
    2: 1.28, // higher-spending month
    1: 0.98,
    0: 1.0,
  };

  const transactions = [];
  let txCounter = 1;

  const pushTx = ({ userId, catId, amount, type, description, date, walletId, toWalletId }) => {
    transactions.push({
      id: `tx_demo_${String(txCounter++).padStart(4, '0')}`,
      group_id: gid,
      user_id: userId,
      category_id: catId || null,
      wallet_id: walletId || walletForCategory(catId),
      ...(toWalletId ? { to_wallet_id: toWalletId } : {}),
      amount: Math.round(amount / 1000) * 1000,
      type,
      description,
      date,
      created_at: date,
    });
  };

  // Generate 6 calendar months of realistic financial data up to today
  for (let offset = 5; offset >= 0; offset -= 1) {
    const target = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const year = target.getFullYear();
    const monthIdx = target.getMonth();
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const maxAllowedDay = offset === 0 ? Math.min(now.getDate(), daysInMonth) : daysInMonth;
    const factor = monthSpendingFactors[offset] ?? 1;

    const makeDayKey = (dayNum) => {
      const clampedDay = Math.max(1, Math.min(dayNum, maxAllowedDay));
      return toLocalDateKey(new Date(year, monthIdx, clampedDay));
    };

    // Monthly recurring incomes
    pushTx({
      userId: uid1,
      catId: 'sys_8',
      amount: 8500000,
      type: 'income',
      description: 'Gaji Bulanan Andi',
      date: makeDayKey(1),
    });

    if (maxAllowedDay >= 2 || offset > 0) {
      pushTx({
        userId: uid2,
        catId: 'sys_8',
        amount: 6200000,
        type: 'income',
        description: 'Gaji Bulanan Sari',
        date: makeDayKey(Math.min(2, maxAllowedDay)),
      });
    }

    if (offset === 4 || offset === 2 || offset === 0) {
      pushTx({
        userId: uid3,
        catId: 'sys_9',
        amount: offset === 0 ? 2250000 : 1850000,
        type: 'income',
        description: offset === 2 ? 'Bonus Proyek Klien' : 'Insentif Kontribusi Tim',
        date: makeDayKey(offset === 0 ? Math.min(4, maxAllowedDay) : 15),
      });
    }

    if (offset === 3 || offset === 1) {
      pushTx({
        userId: uid4,
        catId: 'sys_10',
        amount: offset === 1 ? 1450000 : 1150000,
        type: 'income',
        description: 'Imbal Hasil Reksadana & Dividen',
        date: makeDayKey(20),
      });
    }

    // Current month includes guaranteed rich expense spread up to today so budget statuses (safe/warn/danger) are visible
    if (offset === 0) {
      const currentMonthPresetExpenses = [
        { userId: uid1, catId: 'sys_4', amount: 740000, desc: 'Tagihan listrik & air bulanan', day: 1 },
        { userId: uid2, catId: 'sys_4', amount: 460000, desc: 'Internet fiber rumah & kantor', day: 2 },
        { userId: uid1, catId: 'sys_1', amount: 420000, desc: 'Belanja bahan makanan mingguan', day: 2 },
        { userId: uid3, catId: 'sys_2', amount: 280000, desc: 'Isi BBM & saldo e-toll', day: 3 },
        { userId: uid4, catId: 'sys_3', amount: 890000, desc: 'Pembelian perlengkapan kerja tim', day: 3 },
        { userId: uid2, catId: 'cat_home', amount: 480000, desc: 'Kebutuhan rumah tangga & kebersihan', day: 4 },
        { userId: uid1, catId: 'sys_1', amount: 345000, desc: 'Makan siang evaluasi proyek', day: 4 },
        { userId: uid3, catId: 'sys_6', amount: 265000, desc: 'Vitamin & perlengkapan P3K', day: 5 },
        { userId: uid4, catId: 'sys_5', amount: 380000, desc: 'Nonton bioskop & makan malam', day: 5 },
        { userId: uid2, catId: 'sys_1', amount: 290000, desc: 'Kopi, roti & snack bersama', day: 6 },
        { userId: uid1, catId: 'sys_2', amount: 195000, desc: 'Transportasi meeting klien', day: 6 },
        { userId: uid3, catId: 'sys_7', amount: 320000, desc: 'Langganan kursus & e-book teknis', day: 6 },
        { userId: uid4, catId: 'sys_3', amount: 460000, desc: 'Aksesori & kebutuhan harian', day: 6 },
        { userId: uid2, catId: 'sys_1', amount: 520000, desc: 'Belanja buah & lauk segar', day: 5 },
      ];
      currentMonthPresetExpenses.forEach((item) => {
        pushTx({
          userId: item.userId,
          catId: item.catId,
          amount: item.amount,
          type: 'expense',
          description: item.desc,
          date: makeDayKey(item.day),
        });
      });
    } else {
      // Previous 5 full months: 19 varied expenses across all days & categories
      const countForMonth = 19;
      for (let i = 0; i < countForMonth; i += 1) {
        const tpl = EXPENSE_TEMPLATES[(i + offset * 3) % EXPENSE_TEMPLATES.length];
        const rawAmount = tpl.min + rand() * (tpl.max - tpl.min);
        const day = Math.max(1, Math.min(daysInMonth, Math.floor(1 + (i / countForMonth) * daysInMonth + rand() * 2)));
        const userId = memberWeights[Math.floor(rand() * memberWeights.length)];
        pushTx({
          userId,
          catId: tpl.catId,
          amount: rawAmount * factor,
          type: 'expense',
          description: tpl.desc,
          date: makeDayKey(day),
        });
      }
    }
  }

  // Tambahkan 2 transaksi transfer antar dompet
  pushTx({
    userId: uid1,
    catId: null,
    walletId: 'w_bca',
    toWalletId: 'w_gopay',
    amount: 1500000,
    type: 'transfer',
    description: 'Top up saldo GoPay dari BCA',
    date: daysAgoKey(2),
  });
  pushTx({
    userId: uid2,
    catId: null,
    walletId: 'w_bca',
    toWalletId: 'w_cash',
    amount: 1000000,
    type: 'transfer',
    description: 'Tarik tunai kas mingguan',
    date: daysAgoKey(4),
  });

  // Sort transactions newest first
  transactions.sort((a, b) => b.date.localeCompare(a.date));

  // Budgets for current month and previous 2 months
  const budgetTemplates = [
    { category_id: 'sys_1', amount: 1900000 }, // ~83% warn in current month
    { category_id: 'sys_2', amount: 1200000 }, // safe
    { category_id: 'sys_4', amount: 1400000 }, // ~86% warn
    { category_id: 'sys_3', amount: 1100000 }, // >100% danger
    { category_id: 'cat_home', amount: 800000 }, // safe
    { category_id: 'sys_5', amount: 500000 }, // safe
  ];

  const budgets = [];
  for (let mOffset = 0; mOffset <= 2; mOffset += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - mOffset, 1);
    const mKey = formatLocalMonth(d.getFullYear(), d.getMonth());
    budgetTemplates.forEach((bt) => {
      budgets.push({
        id: generateId(),
        group_id: gid,
        category_id: bt.category_id,
        amount: bt.amount,
        month: mKey,
        alert_threshold_1: 80,
        alert_threshold_2: 100,
      });
    });
  }

  const savingsGoals = [
    {
      id: 'goal_1',
      group_id: gid,
      name: 'Dana Darurat Keluarga',
      description: 'Cadangan 6 bulan biaya hidup & operasional',
      icon: '🛡️',
      color: '#10b981',
      target_amount: 30000000,
      current_amount: 19500000,
      deadline: daysAheadKey(180),
      is_completed: false,
      created_at: daysAgoKey(120),
    },
    {
      id: 'goal_2',
      group_id: gid,
      name: 'Liburan Akhir Tahun',
      description: 'Akomodasi & transportasi bersama',
      icon: '🏖️',
      color: '#3b82f6',
      target_amount: 12000000,
      current_amount: 8400000,
      deadline: daysAheadKey(60),
      is_completed: false,
      created_at: daysAgoKey(90),
    },
  ];

  const debtRecords = [
    {
      id: 'debt_1',
      group_id: gid,
      person_name: 'Vendor Percetakan Maju',
      type: 'owe',
      amount: 1250000,
      remaining_amount: 750000,
      description: 'DP cetak materi & perlengkapan acara',
      due_date: daysAheadKey(10),
      status: 'active',
      created_at: daysAgoKey(4),
    },
    {
      id: 'debt_2',
      group_id: gid,
      person_name: 'Raka Pratama (Rekan Eksternal)',
      type: 'owed',
      amount: 900000,
      remaining_amount: 450000,
      description: 'Talangan sewa kendaraan & tol',
      due_date: daysAheadKey(7),
      status: 'active',
      created_at: daysAgoKey(9),
    },
    {
      id: 'debt_3',
      group_id: gid,
      person_name: 'Katering Nusantara',
      type: 'owe',
      amount: 600000,
      remaining_amount: 0,
      description: 'Pelunasan konsumsi meeting bulanan',
      due_date: daysAgoKey(3),
      status: 'settled',
      created_at: daysAgoKey(15),
    },
  ];

  const nowIso = new Date().toISOString();
  const notifications = [
    {
      id: generateId(),
      user_id: uid1,
      group_id: gid,
      type: 'budget',
      title: '⚠️ Anggaran Belanja Melebihi Batas',
      message: 'Kategori Belanja bulan ini sudah melampaui anggaran yang ditetapkan.',
      read: false,
      createdAt: nowIso,
    },
    {
      id: generateId(),
      user_id: uid1,
      group_id: gid,
      type: 'transaction',
      title: 'Mode Demo Aktif',
      message: `Data simulasi 6 bulan (${transactions.length} transaksi) siap dilihat di Laporan.`,
      read: false,
      createdAt: nowIso,
    },
  ];

  const recurringTransactions = [
    {
      id: 'rec_1',
      group_id: gid,
      user_id: uid1,
      category_id: 'sys_8',
      wallet_id: 'w_bca',
      type: 'income',
      amount: 8500000,
      description: 'Gaji Bulanan Andi',
      frequency: 'monthly',
      next_run_date: formatLocalMonth(now.getFullYear(), now.getMonth() + 1) + '-01',
      is_active: true,
      is_deleted: false,
      created_at: daysAgoKey(120),
    },
    {
      id: 'rec_2',
      group_id: gid,
      user_id: uid2,
      category_id: 'sys_4',
      wallet_id: 'w_bca',
      type: 'expense',
      amount: 460000,
      description: 'Tagihan Internet Fiber',
      frequency: 'monthly',
      next_run_date: toLocalDateKey(now), // jatuh tempo hari ini untuk demo reminder
      is_active: true,
      is_deleted: false,
      created_at: daysAgoKey(60),
    },
    {
      id: 'rec_3',
      group_id: gid,
      user_id: uid4,
      category_id: 'sys_5',
      wallet_id: 'w_gopay',
      type: 'expense',
      amount: 129000,
      description: 'Langganan Streaming & Musik',
      frequency: 'monthly',
      next_run_date: daysAheadKey(8),
      is_active: true,
      is_deleted: false,
      created_at: daysAgoKey(45),
    },
  ];

  const splitBills = [
    {
      id: 'sb_1',
      group_id: gid,
      title: 'Makan Malam Tim di Resto',
      total_amount: 480000,
      paid_by: uid1,
      date: daysAgoKey(2),
      status: 'open',
      participants: [
        { user_id: uid1, share: 120000, paid: true },
        { user_id: uid2, share: 120000, paid: true },
        { user_id: uid3, share: 120000, paid: false },
        { user_id: uid4, share: 120000, paid: false },
      ],
      is_deleted: false,
      created_at: daysAgoKey(2),
    },
    {
      id: 'sb_2',
      group_id: gid,
      title: 'Patungan Hadiah Ulang Tahun',
      total_amount: 400000,
      paid_by: uid2,
      date: daysAgoKey(14),
      status: 'settled',
      participants: [
        { user_id: uid1, share: 100000, paid: true },
        { user_id: uid2, share: 100000, paid: true },
        { user_id: uid3, share: 100000, paid: true },
        { user_id: uid4, share: 100000, paid: true },
      ],
      is_deleted: false,
      created_at: daysAgoKey(14),
    },
  ];

  return {
    currentUser: uid1,
    currentGroup: gid,
    token: null,
    users,
    groups,
    members,
    categories,
    wallets,
    transactions,
    budgets,
    savingsGoals,
    debtRecords,
    recurringTransactions,
    splitBills,
    notifications,
    syncQueue: [],
    syncStatus: 'synced',
    initialized: true,
  };
};
