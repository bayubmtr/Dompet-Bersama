import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/appContext.js';
import { createDemoData } from '../data/demoData.js';
import { formatCurrency } from '../utils/helpers.js';
import { CURRENT_WEB_VERSION } from '../services/appVersion.js';
import { ArrowRight, Download } from 'lucide-react';

const SCENARIOS = {
  keluarga: {
    label: 'Keluarga',
    period: 'Desember 2026',
    opening: 14250000,
    entries: [
      { id: 'k1', title: 'Gaji Bulanan & Insentif', actor: 'Andi · Bank BCA', type: 'income', amount: 14700000, date: '1 Des' },
      { id: 'k2', title: 'Listrik, Air & Internet Rumah', actor: 'Sari · Bank BCA', type: 'expense', amount: 1200000, date: '2 Des' },
      { id: 'k3', title: 'Belanja Bahan Makanan Mingguan', actor: 'Andi · Tunai', type: 'expense', amount: 765000, date: '4 Des' },
      { id: 'k4', title: 'Setor Tabungan Dana Darurat', actor: 'Sari · Bank BCA', type: 'expense', amount: 2500000, date: '5 Des' },
    ],
  },
  proyek: {
    label: 'Tim Proyek',
    period: 'Kuartal IV 2026',
    opening: 22800000,
    entries: [
      { id: 'p1', title: 'Termin Kedua Klien Alpha', actor: 'Andi · Rekening Tim', type: 'income', amount: 35000000, date: '2 Des' },
      { id: 'p2', title: 'Sewa Ruang Kerja Bersama', actor: 'Rina · Rekening Tim', type: 'expense', amount: 4500000, date: '3 Des' },
      { id: 'p3', title: 'Cetak Materi & Perlengkapan', actor: 'Budi · Kas Tunai', type: 'expense', amount: 1850000, date: '5 Des' },
      { id: 'p4', title: 'Makan Siang Evaluasi Vendor', actor: 'Sari · GoPay', type: 'expense', amount: 640000, date: '6 Des' },
    ],
  },
  komunitas: {
    label: 'Komunitas',
    period: 'Desember 2026',
    opening: 6400000,
    entries: [
      { id: 'c1', title: 'Iuran Kas Anggota Bulanan', actor: 'Rina · Bank BCA', type: 'income', amount: 4800000, date: '1 Des' },
      { id: 'c2', title: 'Konsumsi Rapat Rutin', actor: 'Budi · Tunai', type: 'expense', amount: 420000, date: '3 Des' },
      { id: 'c3', title: 'Perlengkapan Acara Akhir Tahun', actor: 'Sari · GoPay', type: 'expense', amount: 1650000, date: '5 Des' },
      { id: 'c4', title: 'Donasi Kegiatan Sosial', actor: 'Andi · Bank BCA', type: 'expense', amount: 1000000, date: '6 Des' },
    ],
  },
};

const REPORT_SAMPLE_ROWS = [
  { label: 'Saldo Awal (bawaan)', income: null, expense: null, net: null, balance: 28500000, isOpening: true },
  { label: 'September 2026', income: 15850000, expense: 6420000, net: 9430000, balance: 37930000 },
  { label: 'Oktober 2026', income: 16550000, expense: 8910000, net: 7640000, balance: 45570000 },
  { label: 'November 2026', income: 16150000, expense: 7132000, net: 9018000, balance: 54588000 },
  { label: 'Desember 2026', income: 16950000, expense: 6045000, net: 10905000, balance: 65493000 },
];

const SPLIT_PRESETS = [240000, 480000, 750000, 1200000];

const FAQ_ITEMS = [
  {
    q: 'Apakah Dompet Bersama gratis digunakan?',
    a: 'Ya, seluruh fitur Dompet Bersama termasuk mode offline lokal, sinkronisasi cloud multi-anggota, laporan keuangan, patungan, dan aplikasi Android tersedia gratis.',
  },
  {
    q: 'Apakah bisa dipakai tanpa internet?',
    a: 'Bisa. Anda dapat membuat grup lokal yang tersimpan penuh di perangkat, atau grup online yang tetap bisa mencatat saat offline dan otomatis tersinkron ketika koneksi kembali.',
  },
  {
    q: 'Bagaimana perhitungan sisa saldo dari bulan sebelumnya?',
    a: 'Laporan Keuangan memisahkan pemasukan dan pengeluaran periode aktif dengan Saldo Awal bawaan dari akumulasi periode sebelumnya, sehingga Anda melihat performa bulan berjalan sekaligus Saldo Akhir kas yang akurat.',
  },
  {
    q: 'Apakah transfer antar rekening dihitung sebagai pengeluaran?',
    a: 'Tidak. Transfer antar dompet seperti pindah dana dari Bank ke E-Wallet atau tarik tunai hanya memperbarui saldo masing-masing dompet tanpa mengacaukan total pemasukan dan pengeluaran.',
  },
  {
    q: 'Bagaimana cara mengundang pasangan atau tim ke grup?',
    a: 'Buat grup dalam mode Online, lalu bagikan kode undangan 6 huruf atau tautan WhatsApp dari menu Anggota. Anggota baru cukup masuk dan bergabung dengan satu klik.',
  },
];

export default function Landing() {
  const { state, dispatch, showToast } = useApp();
  const navigate = useNavigate();

  const [scenarioKey, setScenarioKey] = useState('keluarga');
  const [splitTotal, setSplitTotal] = useState(480000);
  const [splitPeople, setSplitPeople] = useState(4);

  const scenario = SCENARIOS[scenarioKey];
  const scenarioTotals = useMemo(() => {
    const income = scenario.entries
      .filter((e) => e.type === 'income')
      .reduce((s, e) => s + e.amount, 0);
    const expense = scenario.entries
      .filter((e) => e.type === 'expense')
      .reduce((s, e) => s + e.amount, 0);
    return {
      income,
      expense,
      closing: scenario.opening + income - expense,
    };
  }, [scenario]);

  const splitCalc = useMemo(() => {
    const safeTotal = Math.max(0, Number(splitTotal) || 0);
    const base = Math.floor(safeTotal / splitPeople);
    const remainder = safeTotal - base * splitPeople;
    return {
      base,
      firstPerson: base + remainder,
      remainder,
    };
  }, [splitTotal, splitPeople]);

  const handleOpenDemo = () => {
    dispatch({ type: 'MERGE_DATA', payload: createDemoData() });
    showToast('Mode demo aktif dengan data simulasi 6 bulan');
    navigate('/reports');
  };

  const isLoggedIn = Boolean(state.currentUser);

  return (
    <div className="landing-root">
      {/* Header Navigation */}
      <header className="landing-nav">
        <div className="landing-container landing-nav-inner">
          <Link to="/" className="landing-brand">
            <img src="/logo.svg" alt="Dompet Bersama" width={30} height={30} />
            <span>Dompet Bersama</span>
          </Link>

          <nav className="landing-nav-links" aria-label="Navigasi utama">
            <a href="#laporan">Laporan</a>
            <a href="#fitur">Fitur</a>
            <a href="#cara-kerja">Cara Kerja</a>
            <a href="#faq">Tanya Jawab</a>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="landing-btn landing-btn-ghost"
              onClick={handleOpenDemo}
            >
              Lihat Demo
            </button>
            <Link
              to={isLoggedIn ? '/' : '/auth'}
              className="landing-btn landing-btn-primary"
            >
              {isLoggedIn ? 'Buka Aplikasi' : 'Masuk'}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="landing-hero">
          <div className="landing-container landing-hero-grid">
            <div className="landing-hero-copy">
              <h1>Satu buku kas untuk semua.</h1>
              <p className="landing-lead">
                Catat pemasukan dan pengeluaran bersama keluarga, pasangan, atau tim proyek.
                Lengkap dengan saldo bawaan periode, multi-dompet, patungan, dan laporan siap ekspor.
              </p>
              <div className="landing-cta-row">
                <Link
                  to={isLoggedIn ? '/' : '/auth'}
                  className="landing-btn landing-btn-primary landing-btn-lg"
                >
                  {isLoggedIn ? 'Buka Dashboard' : 'Mulai Gratis'}
                  <ArrowRight size={17} />
                </Link>
                <button
                  type="button"
                  className="landing-btn landing-btn-outline landing-btn-lg"
                  onClick={handleOpenDemo}
                >
                  Coba Demo 6 Bulan
                </button>
              </div>
              <p className="landing-note">
                Berjalan di Web, PWA, dan Android tanpa biaya langganan.
              </p>
            </div>

            {/* Live Ledger Fragment */}
            <div className="landing-panel" data-ui="ledger-preview">
              <div className="landing-panel-top">
                <div>
                  <div className="landing-panel-title">Posisi Kas</div>
                  <div className="landing-panel-sub">{scenario.period}</div>
                </div>
                <div className="landing-seg" role="tablist" aria-label="Pilih contoh grup">
                  {Object.entries(SCENARIOS).map(([key, item]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={scenarioKey === key}
                      className={scenarioKey === key ? 'active' : ''}
                      onClick={() => setScenarioKey(key)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="landing-reconcile">
                <div>
                  <span>Saldo Awal</span>
                  <strong className="tabular-nums">{formatCurrency(scenario.opening)}</strong>
                </div>
                <div>
                  <span>Pemasukan</span>
                  <strong className="tabular-nums is-in">+{formatCurrency(scenarioTotals.income)}</strong>
                </div>
                <div>
                  <span>Pengeluaran</span>
                  <strong className="tabular-nums is-out">−{formatCurrency(scenarioTotals.expense)}</strong>
                </div>
                <div className="is-closing">
                  <span>Saldo Akhir</span>
                  <strong className="tabular-nums">{formatCurrency(scenarioTotals.closing)}</strong>
                </div>
              </div>

              <div className="landing-tx-table" aria-label="Contoh transaksi">
                {scenario.entries.map((entry) => (
                  <div key={entry.id} className="landing-tx-row">
                    <div className="landing-tx-main">
                      <div className="landing-tx-title">{entry.title}</div>
                      <div className="landing-tx-meta">{entry.actor} · {entry.date}</div>
                    </div>
                    <div className={`landing-tx-amt tabular-nums ${entry.type === 'income' ? 'is-in' : 'is-out'}`}>
                      {entry.type === 'income' ? '+' : '−'}{formatCurrency(entry.amount)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Laporan & Rekonsiliasi (Stone-tinted field) */}
        <section id="laporan" className="landing-band-stone">
          <div className="landing-container landing-split">
            <div className="landing-copy-col">
              <h2>Laporan yang langsung terbaca.</h2>
              <p>
                Filter per bulan atau rentang tanggal kustom tanpa bingung membaca sisa kas bulan lalu.
                Pemasukan dan pengeluaran periode berjalan tetap murni, sementara Saldo Awal dan Saldo Berjalan
                menunjukkan posisi kas sebenarnya dari waktu ke waktu.
              </p>
              <ul className="landing-plain-list">
                <li>Pembandingan otomatis terhadap bulan atau periode sebelumnya</li>
                <li>Rincian per kategori dengan daftar transaksi yang bisa dibuka</li>
                <li>Analisis kontribusi per anggota dan ekspor CSV, PDF, serta WhatsApp</li>
              </ul>
            </div>

            <div className="landing-panel" data-ui="report-table">
              <div className="landing-panel-top">
                <div className="landing-panel-title">Arus Kas &amp; Saldo Berjalan</div>
                <div className="landing-panel-sub">4 bulan terakhir</div>
              </div>
              <div className="landing-table-scroll">
                <table className="landing-data-table">
                  <thead>
                    <tr>
                      <th>Periode</th>
                      <th className="num">Masuk</th>
                      <th className="num">Keluar</th>
                      <th className="num">Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {REPORT_SAMPLE_ROWS.map((row) => (
                      <tr key={row.label} className={row.isOpening ? 'is-opening' : ''}>
                        <td>{row.label}</td>
                        <td className="num is-in">{row.income === null ? '—' : formatCurrency(row.income)}</td>
                        <td className="num is-out">{row.expense === null ? '—' : formatCurrency(row.expense)}</td>
                        <td className="num is-bold">{formatCurrency(row.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Patungan, Dompet & Fitur Harian (Reversed split with Interactive Split Bill Calculator) */}
        <section id="fitur" className="landing-band-light">
          <div className="landing-container landing-split landing-split-reverse">
            <div className="landing-copy-col">
              <h2>Patungan, dompet, dan jadwal rutin.</h2>
              <p>
                Semua kebutuhan kas harian grup berada dalam satu alur kerja yang saling terhubung.
              </p>
              <dl className="landing-feature-defs">
                <div>
                  <dt>Multi-Dompet &amp; Transfer</dt>
                  <dd>Pisahkan saldo tunai, rekening bank, dan e-wallet. Transfer antar dompet tidak mengacaukan total pengeluaran.</dd>
                </div>
                <div>
                  <dt>Patungan / Split Bill</dt>
                  <dd>Hitung pembagian tagihan makan atau acara bersama secara adil dan tandai siapa saja yang sudah melunasi.</dd>
                </div>
                <div>
                  <dt>Anggaran &amp; Salin Bulan Lalu</dt>
                  <dd>Atur batas pengeluaran tiap kategori, salin anggaran bulan sebelumnya dalam satu klik, dan terima peringatan pada 80% serta 100%.</dd>
                </div>
                <div>
                  <dt>Transaksi Rutin &amp; Hutang Piutang</dt>
                  <dd>Catat gaji bulanan, tagihan internet, serta cicilan hutang dengan pengingat jatuh tempo dan sinkronisasi opsional ke arus kas.</dd>
                </div>
              </dl>
            </div>

            {/* Interactive Split Bill Calculator */}
            <div className="landing-panel" data-ui="split-calculator">
              <div className="landing-panel-top">
                <div>
                  <div className="landing-panel-title">Kalkulator Patungan</div>
                  <div className="landing-panel-sub">Simulasi pembagian tagihan langsung</div>
                </div>
              </div>

              <div className="landing-calc-group">
                <label htmlFor="landing-split-amount">Total Tagihan (Rp)</label>
                <input
                  id="landing-split-amount"
                  type="number"
                  min="0"
                  step="1000"
                  value={splitTotal}
                  onChange={(e) => setSplitTotal(Number(e.target.value))}
                />
                <div className="landing-chip-row">
                  {SPLIT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={splitTotal === preset ? 'active' : ''}
                      onClick={() => setSplitTotal(preset)}
                    >
                      {formatCurrency(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="landing-calc-group">
                <div className="landing-calc-row">
                  <label htmlFor="landing-split-people">Jumlah Orang</label>
                  <strong className="tabular-nums">{splitPeople} anggota</strong>
                </div>
                <input
                  id="landing-split-people"
                  type="range"
                  min="2"
                  max="8"
                  value={splitPeople}
                  onChange={(e) => setSplitPeople(Number(e.target.value))}
                />
              </div>

              <div className="landing-calc-result">
                <div>
                  <span>Iuran per anggota</span>
                  <strong className="tabular-nums">{formatCurrency(splitCalc.base)}</strong>
                </div>
                {splitCalc.remainder > 0 && (
                  <p className="landing-calc-note">
                    Pembulatan sisa {formatCurrency(splitCalc.remainder)} dialokasikan ke pembayar pertama ({formatCurrency(splitCalc.firstPerson)}).
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Cara Kerja & Platform (Deep Forest Band) */}
        <section id="cara-kerja" className="landing-band-forest">
          <div className="landing-container">
            <div className="landing-forest-head">
              <h2>Jalan offline, sinkron saat online.</h2>
              <p>
                Mulai dari perangkat sendiri tanpa login, atau aktifkan sinkronisasi cloud agar seluruh anggota selalu melihat catatan terbaru.
              </p>
            </div>

            <ol className="landing-steps-grid">
              <li>
                <h3>Buat grup lokal atau cloud</h3>
                <p>Pilih mode offline jika untuk catatan pribadi, atau aktifkan mode online untuk mengundang pasangan dan tim lewat kode undangan 6 karakter.</p>
              </li>
              <li>
                <h3>Catat transaksi bersama</h3>
                <p>Input dari Web, PWA, atau aplikasi Android—termasuk scan struk belanja dan pemilihan sumber dompet secara langsung.</p>
              </li>
              <li>
                <h3>Pantau laporan &amp; bagikan</h3>
                <p>Evaluasi arus kas per bulan atau rentang tanggal, cek kepatuhan anggaran, lalu kirim ringkasan ke WhatsApp atau simpan sebagai PDF dan CSV.</p>
              </li>
            </ol>

            <div className="landing-forest-actions">
              <a
                href="/dompet-bersama.apk"
                download="dompet-bersama.apk"
                className="landing-btn landing-btn-emerald landing-btn-lg"
              >
                <Download size={17} />
                Unduh APK Android
              </a>
              <Link
                to={isLoggedIn ? '/' : '/auth'}
                className="landing-btn landing-btn-forest-outline landing-btn-lg"
              >
                Buka Aplikasi Web
              </Link>
            </div>
          </div>
        </section>

        {/* Section 5: FAQ */}
        <section id="faq" className="landing-band-light">
          <div className="landing-container landing-faq-grid">
            <div>
              <h2>Pertanyaan yang sering ditanyakan.</h2>
              <p className="landing-faq-lead">
                Ringkasan cara kerja buku kas, saldo bawaan, dan sinkronisasi antar perangkat.
              </p>
              <div style={{ marginTop: 20 }}>
                <a
                  href="https://wa.me/6281370001274?text=Halo%2C%20saya%20butuh%20bantuan%20terkait%20Dompet%20Bersama."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="landing-btn landing-btn-outline"
                >
                  Butuh bantuan? Hubungi WhatsApp
                </a>
              </div>
            </div>
            <div className="landing-faq-list">
              {FAQ_ITEMS.map((item) => (
                <details key={item.q} className="landing-faq-item">
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="landing-band-stone landing-closing">
          <div className="landing-container landing-closing-inner">
            <h2>Rapikan kas bersama hari ini.</h2>
            <p>
              Coba langsung dengan data simulasi 6 bulan atau buat grup baru Anda dalam hitungan detik.
            </p>
            <div className="landing-cta-row">
              <Link
                to={isLoggedIn ? '/' : '/auth'}
                className="landing-btn landing-btn-primary landing-btn-lg"
              >
                {isLoggedIn ? 'Buka Dashboard' : 'Mulai Gratis'}
              </Link>
              <button
                type="button"
                className="landing-btn landing-btn-outline landing-btn-lg"
                onClick={handleOpenDemo}
              >
                Coba Demo 6 Bulan
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div className="landing-footer-brand">
            <strong>Dompet Bersama</strong>
            <span>v{CURRENT_WEB_VERSION} · Buku kas &amp; keuangan kolaboratif</span>
          </div>
          <div className="landing-footer-links">
            <a href="#laporan">Laporan</a>
            <a href="#fitur">Fitur</a>
            <a href="#faq">Tanya Jawab</a>
            <Link to="/auth">Masuk</Link>
            <a href="/dompet-bersama.apk" download="dompet-bersama.apk">APK Android</a>
            <a
              href="https://wa.me/6281370001274?text=Halo%2C%20saya%20butuh%20bantuan%20terkait%20Dompet%20Bersama."
              target="_blank"
              rel="noopener noreferrer"
            >
              Bantuan (WA)
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
