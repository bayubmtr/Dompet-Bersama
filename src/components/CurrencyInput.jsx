/**
 * CurrencyInput - Input field yang otomatis memformat angka dengan pemisah ribuan.
 * Mendukung format Rupiah (titik sebagai pemisah ribuan).
 * 
 * Props:
 * - value: number (nilai mentah, tanpa format)
 * - onChange: (rawNumber: number) => void
 * - placeholder: string
 * - className: string
 * - style: object
 */
export default function CurrencyInput({ value, onChange, placeholder = '0', className = 'form-input', style = {}, inputStyle = {} }) {
  // Format angka ke string dengan titik sebagai pemisah ribuan
  const formatDisplay = (num) => {
    if (!num && num !== 0) return '';
    return Number(num).toLocaleString('id-ID');
  };

  // Saat user mengetik, bersihkan karakter non-angka dan update state
  const handleChange = (e) => {
    // Hapus semua karakter bukan angka
    const raw = e.target.value.replace(/\D/g, '');
    const numericValue = raw === '' ? '' : parseInt(raw, 10);
    onChange(numericValue);
  };

  return (
    <div style={{ position: 'relative', ...style }}>
      <span style={{
        position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)',
        color: 'var(--text-muted)', fontSize: '.85rem', fontWeight: 600,
        pointerEvents: 'none', userSelect: 'none'
      }}>
        Rp
      </span>
      <input
        type="text"
        inputMode="numeric"
        className={className}
        style={{ paddingLeft: 36, textAlign: 'right', fontWeight: 600, letterSpacing: '.02em', ...inputStyle }}
        value={formatDisplay(value)}
        onChange={handleChange}
        placeholder={placeholder}
      />
    </div>
  );
}
