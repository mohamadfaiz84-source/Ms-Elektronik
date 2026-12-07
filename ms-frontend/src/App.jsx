import { useState, useEffect, useCallback } from 'react'
import './App.css'

const API = import.meta.env.VITE_API_URL || ''
// Ganti dengan nomor WhatsApp Admin Toko (gunakan awalan 62 tanpa + atau spasi)
const WA_TOKO = '6281234567890'

// ── Helper: Format input harga dengan titik ribuan (30000 -> 30.000) ──
function formatRupiahInput(value) {
  if (value === null || value === undefined) return ''
  const digits = String(value).replace(/\D/g, '')
  if (!digits) return ''
  return Number(digits).toLocaleString('id-ID')
}

// ── Helper: Format nomor HP lokal (08...) ke format WA (628...) ──
function formatWaNumber(phone) {
  if (!phone) return ''
  let cleaned = phone.replace(/\D/g, '')
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.slice(1)
  } else if (!cleaned.startsWith('62')) {
    cleaned = '62' + cleaned
  }
  return cleaned
}

// ── Helper: Cek apakah tanggal adalah Hari Ini / Kemarin / Label Tanggal ──
function getDateCategory(dateInput) {
  const d = new Date(dateInput)
  const now = new Date()

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfYesterday = new Date(startOfToday)
  startOfYesterday.setDate(startOfToday.getDate() - 1)

  const targetDay = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dateKey = `${targetDay.getFullYear()}-${String(targetDay.getMonth() + 1).padStart(2, '0')}-${String(targetDay.getDate()).padStart(2, '0')}`
  const fullDateStr = targetDay.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

  if (targetDay.getTime() === startOfToday.getTime()) {
    return { key: dateKey, type: 'today', label: `📅 Hari Ini — ${fullDateStr}` }
  }
  if (targetDay.getTime() === startOfYesterday.getTime()) {
    return { key: dateKey, type: 'yesterday', label: `⏪ Kemarin — ${fullDateStr}` }
  }
  return { key: dateKey, type: 'older', label: `🗓️ ${fullDateStr}` }
}

// ── Helper: Pecah detail_produk menjadi badge info & list item ──
function parseOrderDetails(rawText) {
  if (!rawText) return { bayar: null, kirim: null, delivered: false, alamat: null, items: [] }

  let text = rawText.trim()
  let bayar = null
  let kirim = null
  let delivered = false
  let alamat = null

  const bayarMatch = text.match(/^\[(CASH|QRIS)\]\s*/i)
  if (bayarMatch) {
    bayar = bayarMatch[1].toUpperCase()
    text = text.slice(bayarMatch[0].length)
  }

  const kirimMatch = text.match(/^\[(AMBIL DI TEMPAT|KASIR TOKO|(SUDAH )?DIANTAR:\s*([^\]]+))\]\s*/i)
  if (kirimMatch) {
    if (kirimMatch[3]) {
      kirim = 'DIANTAR'
      delivered = Boolean(kirimMatch[2])
      alamat = kirimMatch[3].trim()
    } else {
      kirim = kirimMatch[1].toUpperCase()
    }
    text = text.slice(kirimMatch[0].length)
  }

  const rawItems = text.split(/,\s*(?=[^,]+?\(x\d+\))/i).map(s => s.trim()).filter(Boolean)
  const items = rawItems.map(itemStr => {
    const m = itemStr.match(/^(.*?)\s*\(x(\d+)\)$/i)
    if (m) return { nama: m[1].trim(), qty: parseInt(m[2], 10) }
    return { nama: itemStr, qty: null }
  })

  return { bayar, kirim, delivered, alamat, items }
}

// ── Helper: Buat link WhatsApp Konfirmasi ke Toko (Dari Pembeli) ──
function buildStoreWaUrl(receipt) {
  if (!receipt) return '#'
  const parsed = parseOrderDetails(receipt.detail_produk)
  const itemLines = parsed.items
    .map(i => `• ${i.nama}${i.qty !== null ? ` (x${i.qty})` : ''}`)
    .join('\n')

  const kirimInfo = parsed.kirim === 'DIANTAR'
    ? `Diantar Kurir\n*Alamat:* ${parsed.alamat}`
    : 'Ambil di Tempat'

  const pesan = [
    `Halo Admin *Toko MS Elektronik*, mohon validasi pesanan baru saya:`,
    ``,
    `*No. Nota:* #${receipt.id || '-'}`,
    `*Nama:* ${receipt.nama_pembeli || '-'}`,
    `*No. HP:* ${receipt.no_hp_pembeli || '-'}`,
    `*Metode Bayar:* ${parsed.bayar || '-'}`,
    `*Pengambilan:* ${kirimInfo}`,
    ``,
    `*Daftar Barang:*`,
    itemLines,
    ``,
    `*Total Bayar:* Rp ${Number(receipt.total_bayar).toLocaleString('id-ID')}`,
    ``,
    `Mohon dicek & divalidasi ya Admin, terima kasih!`
  ].join('\n')

  return `https://wa.me/${WA_TOKO}?text=${encodeURIComponent(pesan)}`
}

// ── Helper: Buat link WhatsApp ke Pembeli (Dari Admin) ──
function buildCustomerWaUrl(order) {
  const waNumber = formatWaNumber(order?.no_hp_pembeli)
  if (!waNumber) return '#'
  const parsed = parseOrderDetails(order.detail_produk)
  const itemLines = parsed.items
    .map(i => `• ${i.nama}${i.qty !== null ? ` (x${i.qty})` : ''}`)
    .join('\n')

  let statusInfo = ''
  if (order.status_pembayaran === 'pending') {
    statusInfo = `Pesanan Anda sedang dalam proses pengecekan & validasi pembayaran oleh admin kami.`
  } else if (order.status_pembayaran === 'failed') {
    statusInfo = `Mohon maaf, pesanan *Nota #${order.id}* belum dapat kami proses / dibatalkan. Silakan hubungi admin untuk informasi lebih lanjut.`
  } else {
    statusInfo = parsed.kirim === 'DIANTAR'
      ? (parsed.delivered
          ? `Pesanan Anda sudah divalidasi LUNAS dan selesai kami antar ke alamat *${parsed.alamat}*.`
          : `Pesanan Anda sudah divalidasi LUNAS, sedang kami siapkan dan akan segera diantar ke alamat *${parsed.alamat}*.`)
      : `Pesanan Anda sudah divalidasi LUNAS dan dapat langsung diambil di *Toko MS Elektronik*.`
  }

  const pesan = [
    `Halo Kak *${order.nama_pembeli || 'Pelanggan'}*, terima kasih telah berbelanja di *Toko MS Elektronik*!`,
    ``,
    `Informasi pesanan *Nota #${order.id}*:`,
    itemLines,
    `*Total:* Rp ${Number(order.total_bayar).toLocaleString('id-ID')} (${order.status_pembayaran === 'success' ? 'LUNAS' : order.status_pembayaran === 'failed' ? 'DITOLAK' : 'MENUNGGU VALIDASI'})`,
    ``,
    statusInfo
  ].join('\n')

  return `https://wa.me/${waNumber}?text=${encodeURIComponent(pesan)}`
}

// ── Komponen Struk Khusus Cetak (Hidden di layar, tampil saat Print) ──
function ReceiptPrintArea({ receipt }) {
  if (!receipt) return null
  const parsed = parseOrderDetails(receipt.detail_produk)
  const tgl = receipt.tanggal ? new Date(receipt.tanggal) : new Date()

  return (
    <div id="receipt-print-area">
      <div className="receipt-header">
        <h2>TOKO MS-ELEKTRONIK</h2>
        <p>Komponen &amp; Alat Elektronik</p>
        <p className="receipt-divider">--------------------------------</p>
      </div>

      <div className="receipt-meta">
        <div><span>No. Nota</span><span>#{receipt.id || 'BARU'}</span></div>
        <div><span>Tanggal</span><span>{tgl.toLocaleDateString('id-ID')}</span></div>
        <div><span>Waktu</span><span>{tgl.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span></div>
        {receipt.nama_pembeli && <div><span>Pembeli</span><span>{receipt.nama_pembeli}</span></div>}
        {receipt.no_hp_pembeli && <div><span>No. HP</span><span>{receipt.no_hp_pembeli}</span></div>}
        {parsed.bayar && <div><span>Pembayaran</span><span>{parsed.bayar} (LUNAS)</span></div>}
        {parsed.kirim && (
          <div>
            <span>Transaksi</span>
            <span>{parsed.kirim === 'DIANTAR' ? 'DIANTAR KURIR' : parsed.kirim}</span>
          </div>
        )}
      </div>

      {parsed.alamat && (
        <div className="receipt-address">
          <strong>Alamat Kirim:</strong>
          <div>{parsed.alamat}</div>
        </div>
      )}

      <p className="receipt-divider">--------------------------------</p>
      <div className="receipt-items">
        {receipt.itemsDetail && receipt.itemsDetail.length > 0 ? (
          receipt.itemsDetail.map((item, idx) => (
            <div key={idx} className="receipt-item-row">
              <div className="receipt-item-name">{item.nama_produk}</div>
              <div className="receipt-item-calc">
                <span>{item.quantity} x Rp {Number(item.harga).toLocaleString('id-ID')}</span>
                <span>Rp {(Number(item.harga) * Number(item.quantity)).toLocaleString('id-ID')}</span>
              </div>
            </div>
          ))
        ) : (
          parsed.items.map((item, idx) => (
            <div key={idx} className="receipt-item-row">
              <div className="receipt-item-calc">
                <span>{item.nama}</span>
                <span>{item.qty !== null ? `x${item.qty}` : ''}</span>
              </div>
            </div>
          ))
        )}
      </div>

      <p className="receipt-divider">--------------------------------</p>
      <div className="receipt-total">
        <span>TOTAL BAYAR</span>
        <span>Rp {Number(receipt.total_bayar).toLocaleString('id-ID')}</span>
      </div>
      <p className="receipt-divider">--------------------------------</p>

      <div className="receipt-footer">
        <p>Terima kasih atas belanja Anda!</p>
        <p>Barang yang sudah dibeli</p>
        <p>tidak dapat ditukar/dikembalikan.</p>
      </div>
    </div>
  )
}

// ── Toast Notification ────────────────────────────────────────
function Toast({ toasts }) {
  return (
    <div className="toast-container no-print">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span className="toast-icon">
            {t.type === 'success' ? '✅' : t.type === 'error' ? '❌' : t.type === 'warning' ? '⚠️' : 'ℹ️'}
          </span>
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  )
}

// ── Confirm Dialog ────────────────────────────────────────────
function ConfirmDialog({ confirm, onYes, onNo }) {
  if (!confirm) return null
  return (
    <div className="image-modal-overlay no-print" onClick={onNo}>
      <div className="confirm-dialog" onClick={e => e.stopPropagation()}>
        <div className="confirm-icon">{confirm.icon || '🗑️'}</div>
        <h4>{confirm.title}</h4>
        <p>{confirm.message}</p>
        <div className="confirm-actions">
          <button className="btn-cancel" onClick={onNo}>Batal</button>
          <button
            className="btn-delete"
            style={{
              padding: '10px 22px',
              fontSize: '13px',
              background: confirm.confirmColor || undefined,
              color: confirm.confirmColor ? '#fff' : undefined
            }}
            onClick={onYes}
          >
            {confirm.confirmText || 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Loading Skeleton ──────────────────────────────────────────
function ProductSkeleton() {
  return (
    <>
      {[...Array(6)].map((_, i) => (
        <div key={i} className="product-card skeleton-card">
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-desc" />
          <div className="skeleton skeleton-image" />
          <div className="skeleton skeleton-price" />
          <div className="skeleton skeleton-btn" />
        </div>
      ))}
    </>
  )
}

// ── Detail Produk Modal ───────────────────────────────────────
function ProductDetailModal({ product, onClose, onAddToCart, onBuy, getImageUrl }) {
  if (!product) return null
  return (
    <div className="image-modal-overlay no-print" onClick={onClose}>
      <div className="product-detail-modal" onClick={e => e.stopPropagation()}>
        <button className="image-modal-close" onClick={onClose}>×</button>
        <div className="product-detail-inner">
          <div className="product-detail-img-wrap">
            <img src={getImageUrl(product.gambar)} alt={product.nama_produk} className="product-detail-img" />
          </div>
          <div className="product-detail-info">
            <h2>{product.nama_produk}</h2>
            <div className="product-detail-price">Rp {product.harga.toLocaleString('id-ID')}</div>
            <div style={{ marginBottom: '12px' }}>
              <span style={{
                padding: '4px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: '700',
                backgroundColor: product.stok === 0 ? '#fee2e2' : product.stok < 5 ? '#fef3c7' : '#d1fae5',
                color: product.stok === 0 ? '#dc2626' : product.stok < 5 ? '#d97706' : '#047857'
              }}>
                {product.stok === 0 ? '❌ Stok Habis' : product.stok < 5 ? `⚠️ Stok Menipis: ${product.stok} pcs` : `✅ Stok: ${product.stok} pcs`}
              </span>
            </div>
            <div className="product-detail-desc">
              <strong>Deskripsi Produk:</strong>
              <p style={{ whiteSpace: 'pre-line', marginTop: '8px', fontSize: '13px', lineHeight: '1.6', color: 'var(--text-muted)', maxHeight: '200px', overflowY: 'auto' }}>
                {product.deskripsi}
              </p>
            </div>
            <div className="action-buttons-row" style={{ marginTop: '20px' }}>
              <button className="btn-buy-now" onClick={() => { onBuy(product); onClose() }} disabled={product.stok === 0}>⚡ Beli Sekarang</button>
              <button className="btn-add-cart" onClick={() => { onAddToCart(product); onClose() }} disabled={product.stok === 0}>+ Keranjang</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Modal Detail, Validasi & Checklist Pesanan ────────────────
function OrderDetailModal({ order, onClose, onToggleDelivery, onPrintReceipt, onValidateOrder }) {
  const [checkedItems, setCheckedItems] = useState({})
  if (!order) return null

  const parsed = parseOrderDetails(order.detail_produk)
  const isPending = order.status_pembayaran === 'pending'
  const isApproved = order.status_pembayaran === 'success'

  const toggleItem = (idx) => {
    setCheckedItems(prev => ({ ...prev, [idx]: !prev[idx] }))
  }

  return (
    <div className="image-modal-overlay no-print" onClick={onClose}>
      <div className="cart-modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px', maxHeight: '90vh', overflowY: 'auto' }}>
        <button className="image-modal-close" onClick={onClose}>×</button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
          <span className="order-id-badge" style={{ fontSize: '14px', padding: '6px 12px' }}>Nota #{order.id}</span>
          <StatusBadge status={order.status_pembayaran} />
          <span style={{ fontSize: '12px', color: '#64748b' }}>{new Date(order.tanggal).toLocaleString('id-ID')}</span>
        </div>

        {/* PANEL VALIDASI PEMBAYARAN JIKA MASIH PENDING */}
        {isPending && (
          <div style={{
            background: '#fffbeb', border: '1.5px solid #fcd34d', borderRadius: '12px',
            padding: '14px', marginBottom: '14px'
          }}>
            <p style={{ margin: '0 0 10px', fontSize: '13px', fontWeight: '800', color: '#92400e' }}>
              ⏳ Pesanan ini menunggu validasi pembayaran Anda:
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => onValidateOrder(order.id, 'approve')}
                style={{
                  flex: 1, padding: '10px 12px', borderRadius: '9px', border: 'none',
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#fff', fontWeight: '800', fontSize: '12.5px', cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(16,185,129,0.25)'
                }}
              >
                ✅ Validasi Lunas &amp; Potong Stok
              </button>
              <button
                type="button"
                onClick={() => onValidateOrder(order.id, 'reject')}
                style={{
                  padding: '10px 14px', borderRadius: '9px', border: '1px solid #fca5a5',
                  background: '#fee2e2', color: '#dc2626', fontWeight: '800', fontSize: '12.5px', cursor: 'pointer'
                }}
              >
                ❌ Tolak
              </button>
            </div>
          </div>
        )}

        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px', marginBottom: '16px', fontSize: '13px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
            <div>
              <span style={{ color: '#64748b' }}>Pembeli: </span>
              <strong style={{ color: '#0f172a' }}>{order.nama_pembeli || '—'}</strong>
              {order.no_hp_pembeli && <span style={{ color: '#475569' }}> ({order.no_hp_pembeli})</span>}
            </div>
            {order.no_hp_pembeli && (
              <a
                href={buildCustomerWaUrl(order)}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '5px',
                  padding: '5px 11px', borderRadius: '8px', fontSize: '12px', fontWeight: '800',
                  background: '#25D366', color: '#ffffff', textDecoration: 'none',
                  boxShadow: '0 2px 8px rgba(37, 211, 102, 0.3)'
                }}
              >
                💬 Chat WA Pembeli
              </a>
            )}
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px', alignItems: 'center' }}>
            {parsed.bayar && (
              <span style={{ padding: '3px 9px', borderRadius: '6px', fontSize: '11px', fontWeight: '800', background: '#ede9fe', color: '#5b21b6' }}>
                💳 {parsed.bayar}
              </span>
            )}
            {parsed.kirim && (
              <span style={{
                padding: '3px 9px', borderRadius: '6px', fontSize: '11px', fontWeight: '800',
                background: parsed.kirim === 'DIANTAR' ? (parsed.delivered ? '#d1fae5' : '#fef3c7') : '#f1f5f9',
                color: parsed.kirim === 'DIANTAR' ? (parsed.delivered ? '#047857' : '#b45309') : '#334155'
              }}>
                {parsed.kirim === 'DIANTAR'
                  ? (parsed.delivered ? '✅ SUDAH DIANTAR' : '🚚 BELUM DIANTAR')
                  : parsed.kirim === 'KASIR TOKO' ? '🖥️ KASIR TOKO' : '🏪 AMBIL DI TEMPAT'}
              </span>
            )}
          </div>
          {parsed.alamat && (
            <div style={{ marginTop: '8px', padding: '8px 10px', background: '#eff6ff', borderRadius: '8px', color: '#1e3a8a', fontSize: '12.5px' }}>
              <strong>📍 Alamat Tujuan:</strong> {parsed.alamat}
            </div>
          )}

          {parsed.kirim === 'DIANTAR' && isApproved && (
            <button
              type="button"
              onClick={() => onToggleDelivery(order.id)}
              style={{
                marginTop: '10px', width: '100%', padding: '9px 12px', borderRadius: '9px',
                border: 'none', fontWeight: '800', fontSize: '12.5px', cursor: 'pointer',
                background: parsed.delivered ? '#f1f5f9' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: parsed.delivered ? '#475569' : '#ffffff',
                boxShadow: parsed.delivered ? 'none' : '0 4px 12px rgba(16,185,129,0.25)'
              }}
            >
              {parsed.delivered ? '↩️ Tandai Belum Diantar' : '✅ Tandai Sudah Diantar'}
            </button>
          )}
        </div>

        <p style={{ margin: '0 0 10px', fontSize: '12.5px', fontWeight: '800', color: '#334155', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          📦 Daftar Barang yang Harus Disiapkan (Klik untuk centang):
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '18px' }}>
          {parsed.items.map((item, idx) => {
            const isChecked = !!checkedItems[idx]
            return (
              <div
                key={idx}
                onClick={() => toggleItem(idx)}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px',
                  padding: '10px 14px', borderRadius: '10px', cursor: 'pointer',
                  border: isChecked ? '1.5px solid #10b981' : '1.5px solid #e2e8f0',
                  background: isChecked ? '#f0fdf4' : '#ffffff',
                  transition: 'all 0.15s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    style={{ width: '17px', height: '17px', accentColor: '#10b981', cursor: 'pointer' }}
                  />
                  <span style={{
                    fontSize: '13.5px', fontWeight: '700',
                    color: isChecked ? '#047857' : '#0f172a',
                    textDecoration: isChecked ? 'line-through' : 'none'
                  }}>
                    {item.nama}
                  </span>
                </div>
                {item.qty !== null && (
                  <span style={{
                    background: isChecked ? '#10b981' : '#eef2ff',
                    color: isChecked ? '#ffffff' : '#4338ca',
                    padding: '4px 10px', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', whiteSpace: 'nowrap'
                  }}>
                    {item.qty} pcs
                  </span>
                )}
              </div>
            )
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '12px', borderTop: '1px dashed #cbd5e1' }}>
          <span style={{ fontSize: '13.5px', fontWeight: '700', color: '#64748b' }}>Total Transaksi:</span>
          <span style={{ fontSize: '19px', fontWeight: '800', color: '#059669', fontVariantNumeric: 'tabular-nums' }}>
            Rp {order.total_bayar.toLocaleString('id-ID')}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
          {isApproved && (
            <button
              type="button"
              onClick={() => onPrintReceipt(order)}
              style={{
                flex: 1, padding: '12px', borderRadius: '10px', border: '1.5px solid #4f46e5',
                background: '#eef2ff', color: '#4338ca', fontWeight: '800', fontSize: '13.5px', cursor: 'pointer'
              }}
            >
              🖨️ Cetak Struk
            </button>
          )}
          <button className="btn-submit" style={{ flex: 1 }} onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Badge Status Pembayaran ───────────────────────────────────
function StatusBadge({ status }) {
  const map = {
    success: { bg: '#d1fae5', color: '#047857', label: '✅ Lunas' },
    pending: { bg: '#fef3c7', color: '#b45309', label: '⏳ Menunggu Validasi' },
    failed:  { bg: '#fee2e2', color: '#dc2626', label: '❌ Ditolak' },
  }
  const s = map[status] || { bg: '#fef3c7', color: '#b45309', label: '⏳ Menunggu Validasi' }
  return (
    <span style={{ padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: '800',
      backgroundColor: s.bg, color: s.color, whiteSpace: 'nowrap', display: 'inline-block' }}>
      {s.label}
    </span>
  )
}

// ═══════════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════════
function App() {
  const [products, setProducts] = useState([])
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ms_cart') || '[]') } catch { return [] }
  })
  const [categories, setCategories] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  const [role, setRole] = useState('customer')
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [loginInput, setLoginInput] = useState({ username: '', password: '' })
  const [loginLoading, setLoginLoading] = useState(false)

  const [previewImage, setPreviewImage] = useState(null)
  const [detailProduct, setDetailProduct] = useState(null)
  const [selectedOrderId, setSelectedOrderId] = useState(null)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [showCartModal, setShowCartModal] = useState(false)

  // State khusus cetak struk & konfirmasi WA
  const [receiptData, setReceiptData] = useState(null)
  const [lastReceipt, setLastReceipt] = useState(null)

  const [toasts, setToasts] = useState([])
  const [confirm, setConfirm] = useState(null)

  // Pembayaran, pengiriman & pembeli
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)
  const [pembeli, setPembeli] = useState({ nama: '', email: '', no_hp: '', alamat: '' })
  const [metodeKirim, setMetodeKirim] = useState('')
  const [paymentStatus, setPaymentStatus] = useState(null)
  const [metodeBayar, setMetodeBayar] = useState('')

  // Sort & filter produk customer
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('semua')
  const [sortKatalog, setSortKatalog] = useState('terbaru')

  // Admin state
  const [orders, setOrders] = useState([])
  const [orderDateFilter, setOrderDateFilter] = useState('today')
  const [filterDiantarOnly, setFilterDiantarOnly] = useState(false)
  const [filterPendingOnly, setFilterPendingOnly] = useState(false)
  const [adminTab, setAdminTab] = useState('kasir') // 'kasir' | 'produk' | 'riwayat'
  const [adminProductSearch, setAdminProductSearch] = useState('')
  const [adminCategoryFilter, setAdminCategoryFilter] = useState('semua')
  const [adminStockFilter, setAdminStockFilter] = useState('semua')
  const [adminSortBy, setAdminSortBy] = useState('terbaru')
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [categoryInput, setCategoryInput] = useState('')
  const [editingCategoryId, setEditingCategoryId] = useState(null)
  const [formData, setFormData] = useState({ nama_produk: '', deskripsi: '', harga: '', stok: '', category_id: '' })
  const [selectedFile, setSelectedFile] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [oldImageName, setOldImageName] = useState('')

  // State Kasir Admin (Beli Langsung / Walk-In POS)
  const [posSearch, setPosSearch] = useState('')
  const [posCategory, setPosCategory] = useState('semua')
  const [posCart, setPosCart] = useState([])
  const [posBuyerName, setPosBuyerName] = useState('')
  const [posBuyerPhone, setPosBuyerPhone] = useState('')
  const [posPayMethod, setPosPayMethod] = useState('cash')
  const [posSubmitting, setPosSubmitting] = useState(false)

  // ── Trigger Print Struk ──────────────────────────────────────
  const triggerPrintReceipt = (orderObj) => {
    setReceiptData(orderObj)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print()
      })
    })
  }

  // ── Toast helper ─────────────────────────────────────────────
  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now()
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }, [])

  // ── Confirm helper ───────────────────────────────────────────
  const showConfirm = (title, message, options = {}) =>
    new Promise(resolve => setConfirm({ title, message, resolve, ...options }))
  const handleConfirmYes = () => { if (confirm?.resolve) confirm.resolve(true); setConfirm(null) }
  const handleConfirmNo  = () => { if (confirm?.resolve) confirm.resolve(false); setConfirm(null) }

  useEffect(() => {
    try { localStorage.setItem('ms_cart', JSON.stringify(cart)) } catch {}
  }, [cart])

  // ── Fetch data ───────────────────────────────────────────────
  const fetchProducts = useCallback(() => {
    fetch(`${API}/api/products`)
      .then(res => res.json())
      .then(data => setProducts(data))
      .catch(() => showToast('Gagal memuat produk', 'error'))
      .finally(() => setIsLoading(false))
  }, [showToast])

  const fetchCategories = useCallback(() => {
    fetch(`${API}/api/categories`)
      .then(res => res.json())
      .then(data => {
        setCategories(data)
        if (data.length > 0)
          setFormData(prev => prev.category_id ? prev : { ...prev, category_id: data[0].id.toString() })
      })
      .catch(() => showToast('Gagal memuat kategori', 'error'))
  }, [showToast])

  const fetchOrders = useCallback(() => {
    fetch(`${API}/api/orders`)
      .then(res => res.json())
      .then(data => setOrders(data))
      .catch(() => showToast('Gagal memuat riwayat order', 'error'))
  }, [showToast])

  useEffect(() => {
    fetchProducts()
    fetchCategories()
    fetchOrders()
  }, [fetchProducts, fetchCategories, fetchOrders])

  // ── Validasi / Tolak Pesanan oleh Admin ──────────────────────
  const handleValidateOrder = async (orderId, action) => {
    const isApprove = action === 'approve'
    const ok = await showConfirm(
      isApprove ? 'Validasi Pesanan Lunas?' : 'Tolak Pesanan?',
      isApprove
        ? `Konfirmasi pembayaran Nota #${orderId} valid? Status akan berubah menjadi LUNAS dan stok produk otomatis dikurangi.`
        : `Apakah Anda yakin ingin menolak / membatalkan Nota #${orderId}?`,
      {
        icon: isApprove ? '✅' : '❌',
        confirmText: isApprove ? 'Ya, Validasi Lunas' : 'Ya, Tolak Pesanan',
        confirmColor: isApprove ? '#059669' : '#dc2626'
      }
    )
    if (!ok) return

    try {
      const res = await fetch(`${API}/api/orders/${orderId}/validate`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal memvalidasi pesanan')
      showToast(data.message, isApprove ? 'success' : 'warning')
      fetchOrders()
      fetchProducts()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  // ── Toggle Status Pengiriman ─────────────────────────────────
  const handleToggleDelivery = async (orderId) => {
    try {
      const res = await fetch(`${API}/api/orders/${orderId}/delivery`, { method: 'PUT' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status pengiriman')
      showToast(data.message, data.delivered ? 'success' : 'info')
      fetchOrders()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  // ── Auth ──────────────────────────────────────────────────────
  const handleLoginSubmit = async (e) => {
    e.preventDefault()
    setLoginLoading(true)
    try {
      const res = await fetch(`${API}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginInput)
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setIsLoggedIn(true); setRole('admin'); setShowLoginModal(false)
        fetchOrders(); fetchCategories()
        showToast(data.message || 'Login berhasil!', 'success')
        setLoginInput({ username: '', password: '' })
      } else {
        showToast(data.message || 'Login gagal!', 'error')
      }
    } catch {
      showToast('Gagal terhubung ke server! Pastikan backend berjalan.', 'error')
    } finally { setLoginLoading(false) }
  }

  const handleLogout = () => {
    setIsLoggedIn(false); setRole('customer'); setEditingId(null)
    setAdminTab('kasir'); setAdminProductSearch(''); setFilterDiantarOnly(false); setFilterPendingOnly(false)
    setAdminCategoryFilter('semua'); setAdminStockFilter('semua'); setAdminSortBy('terbaru')
    showToast('Berhasil logout.', 'success')
  }

  // ── Kasir Admin (Walk-in POS) Functions ───────────────────────
  const addToPosCart = (product) => {
    if (product.stok <= 0) {
      showToast(`Stok "${product.nama_produk}" habis!`, 'warning')
      return
    }
    setPosCart(prev => {
      const existing = prev.find(i => i.id === product.id)
      if (existing) {
        if (existing.quantity >= product.stok) {
          showToast(`Maksimal stok tersedia (${product.stok} pcs)!`, 'warning')
          return prev
        }
        return prev.map(i => i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i)
      }
      return [...prev, { ...product, quantity: 1 }]
    })
  }

  const decreasePosQty = (productId) => {
    setPosCart(prev => {
      const target = prev.find(i => i.id === productId)
      if (!target) return prev
      if (target.quantity <= 1) return prev.filter(i => i.id !== productId)
      return prev.map(i => i.id === productId ? { ...i, quantity: i.quantity - 1 } : i)
    })
  }

  const removeFromPosCart = (productId) => {
    setPosCart(prev => prev.filter(i => i.id !== productId))
  }

  const handlePosCheckout = async (shouldPrint = true) => {
    if (posCart.length === 0) {
      showToast('Pilih minimal 1 barang terlebih dahulu!', 'warning')
      return
    }
    setPosSubmitting(true)
    try {
      const totalPosBayar = posCart.reduce((t, i) => t + (i.harga * i.quantity), 0)
      const bayarTag = posPayMethod === 'qris' ? '[QRIS]' : '[CASH]'
      const itemsText = posCart.map(i => `${i.nama_produk} (x${i.quantity})`).join(', ')
      const detailProduk = `${bayarTag} [KASIR TOKO] ${itemsText}`
      const namaPembeliFinal = posBuyerName.trim() || 'Pelanggan Toko (Walk-in)'

      const res = await fetch(`${API}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          detail_produk: detailProduk,
          total_bayar: totalPosBayar,
          cartItems: posCart,
          nama_pembeli: namaPembeliFinal,
          no_hp_pembeli: posBuyerPhone.trim() || '',
          is_admin_pos: true
        })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal memproses transaksi kasir')

      const receiptObj = {
        id: data.id,
        tanggal: new Date().toISOString(),
        nama_pembeli: namaPembeliFinal,
        no_hp_pembeli: posBuyerPhone.trim() || '',
        detail_produk: detailProduk,
        total_bayar: totalPosBayar,
        itemsDetail: [...posCart]
      }

      showToast(data.message || `Transaksi Kasir #${data.id} Lunas!`, 'success')
      setPosCart([])
      setPosBuyerName('')
      setPosBuyerPhone('')
      setPosSearch('')
      fetchProducts()
      fetchOrders()

      if (shouldPrint) {
        triggerPrintReceipt(receiptObj)
      }
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setPosSubmitting(false)
    }
  }

  // ── Produk CRUD ───────────────────────────────────────────────
  const handleChange = (e) => {
    const { name, value } = e.target
    if (name === 'harga') {
      setFormData({ ...formData, harga: formatRupiahInput(value) })
    } else {
      setFormData({ ...formData, [name]: value })
    }
  }
  const handleFileChange = (e) => setSelectedFile(e.target.files[0])

  const startEdit = (product) => {
    setEditingId(product.id); setOldImageName(product.gambar)
    setFormData({
      nama_produk: product.nama_produk, deskripsi: product.deskripsi,
      harga: formatRupiahInput(product.harga), stok: product.stok.toString(),
      category_id: product.category_id ? product.category_id.toString() : (categories[0]?.id.toString() || '')
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEdit = () => {
    setEditingId(null); setOldImageName('')
    setFormData({ nama_produk: '', deskripsi: '', harga: '', stok: '', category_id: categories[0]?.id.toString() || '' })
    setSelectedFile(null)
    if (document.getElementById('fileInput')) document.getElementById('fileInput').value = ''
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const rawHarga = formData.harga.replace(/\./g, '')
    if (!rawHarga || Number(rawHarga) <= 0) {
      showToast('Masukkan harga produk yang valid!', 'warning')
      return
    }
    const dataToSend = new FormData()
    dataToSend.append('nama_produk', formData.nama_produk)
    dataToSend.append('deskripsi', formData.deskripsi)
    dataToSend.append('harga', rawHarga)
    dataToSend.append('stok', formData.stok)
    dataToSend.append('category_id', formData.category_id || categories[0]?.id.toString() || '1')
    if (selectedFile) dataToSend.append('gambarFile', selectedFile)
    if (editingId) dataToSend.append('gambarLama', oldImageName)

    const url = editingId ? `${API}/api/products/${editingId}` : `${API}/api/products`
    fetch(url, { method: editingId ? 'PUT' : 'POST', body: dataToSend })
      .then(res => res.json())
      .then(data => { showToast(data.message, 'success'); cancelEdit(); fetchProducts() })
      .catch(() => showToast('Gagal memproses produk', 'error'))
  }

  const deleteProduct = async (id, nama) => {
    const ok = await showConfirm('Hapus Produk', `Apakah Anda yakin ingin menghapus "${nama}"?`)
    if (!ok) return
    fetch(`${API}/api/products/${id}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(data => { showToast(data.message, 'success'); if (editingId === id) cancelEdit(); fetchProducts(); setCart(prev => prev.filter(i => i.id !== id)) })
      .catch(() => showToast('Gagal menghapus produk', 'error'))
  }

  // ── Kategori CRUD ─────────────────────────────────────────────
  const handleSaveCategory = (e) => {
    e.preventDefault()
    if (!categoryInput.trim()) return
    const url = editingCategoryId ? `${API}/api/categories/${editingCategoryId}` : `${API}/api/categories`
    fetch(url, { method: editingCategoryId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nama_kategori: categoryInput }) })
      .then(res => res.json())
      .then(data => { showToast(data.message || 'Kategori berhasil disimpan!', 'success'); setCategoryInput(''); setEditingCategoryId(null); fetchCategories() })
      .catch(() => showToast('Gagal menyimpan kategori', 'error'))
  }

  const startEditCategory  = (cat) => { setEditingCategoryId(cat.id); setCategoryInput(cat.nama_kategori) }
  const cancelEditCategory = () => { setEditingCategoryId(null); setCategoryInput('') }

  const handleDeleteCategory = async (id, nama) => {
    const ok = await showConfirm('Hapus Kategori', `Hapus kategori "${nama}"?`)
    if (!ok) return
    fetch(`${API}/api/categories/${id}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(data => { showToast(data.message || 'Kategori dihapus!', 'success'); fetchCategories(); if (activeCategory === id.toString()) setActiveCategory('semua') })
      .catch(() => showToast('Gagal menghapus kategori', 'error'))
  }

  // ── Cart Customer ─────────────────────────────────────────────
  const addToCart = (product) => {
    const existing = cart.find(item => item.id === product.id)
    if (existing) {
      if (existing.quantity >= product.stok) { showToast('Stok tidak mencukupi!', 'warning'); return false }
      setCart(prev => prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item))
    } else {
      setCart(prev => [...prev, { ...product, quantity: 1 }])
    }
    showToast(`${product.nama_produk} ditambahkan ke keranjang`, 'success')
    return true
  }

  const handleDirectBuy = (product) => { const ok = addToCart(product); if (ok) setShowCartModal(true) }

  const decreaseQuantity = (productId) => {
    const target = cart.find(item => item.id === productId)
    if (target.quantity === 1) setCart(prev => prev.filter(item => item.id !== productId))
    else setCart(prev => prev.map(item => item.id === productId ? { ...item, quantity: item.quantity - 1 } : item))
  }

  const removeFromCart = async (productId, namaProduk) => {
    const ok = await showConfirm('Hapus dari Keranjang', `Hapus "${namaProduk}" dari keranjang?`)
    if (ok) setCart(prev => prev.filter(item => item.id !== productId))
  }

  // ── Checkout Customer -> Masuk Antrean Validasi Admin ─────────
  const handleCheckoutSubmit = async () => {
    if (cart.length === 0) return
    if (!pembeli.nama.trim() || !pembeli.email.trim() || !pembeli.no_hp.trim()) {
      showToast('Lengkapi data diri (Nama, Email, No HP) sebelum melanjutkan!', 'warning'); return
    }
    if (!metodeKirim) {
      showToast('Pilih metode pengambilan (Diantar atau Ambil di Tempat)!', 'warning'); return
    }
    if (metodeKirim === 'delivery' && !pembeli.alamat.trim()) {
      showToast('Masukkan alamat lengkap pengiriman!', 'warning'); return
    }
    if (!metodeBayar) {
      showToast('Pilih metode pembayaran terlebih dahulu!', 'warning'); return
    }

    setIsProcessingPayment(true)
    try {
      const totalBayar = cart.reduce((t, i) => t + (i.harga * i.quantity), 0)
      const metodeBayarLabel = metodeBayar === 'qris' ? '[QRIS]' : '[CASH]'
      const metodeKirimLabel = metodeKirim === 'delivery'
        ? `[DIANTAR: ${pembeli.alamat.trim()}]`
        : '[AMBIL DI TEMPAT]'
      const itemsText = cart.map(i => `${i.nama_produk} (x${i.quantity})`).join(', ')
      const detailProduk = `${metodeBayarLabel} ${metodeKirimLabel} ${itemsText}`

      const res = await fetch(`${API}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          detail_produk: detailProduk,
          total_bayar: totalBayar,
          cartItems: cart,
          nama_pembeli: pembeli.nama,
          no_hp_pembeli: pembeli.no_hp
        })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal membuat pesanan')

      setLastReceipt({
        id: data.id,
        tanggal: new Date().toISOString(),
        nama_pembeli: pembeli.nama,
        no_hp_pembeli: pembeli.no_hp,
        detail_produk: detailProduk,
        total_bayar: totalBayar,
        itemsDetail: [...cart]
      })

      setPaymentStatus('pending_validation')
      setCart([])
      setShowCartModal(false)
      setMetodeBayar('')
      setMetodeKirim('')
      fetchOrders()
      setPembeli({ nama: '', email: '', no_hp: '', alamat: '' })
    } catch (err) {
      showToast(`Gagal Checkout: ${err.message}`, 'error')
    } finally {
      setIsProcessingPayment(false)
    }
  }

  const deleteOrderLog = async (id) => {
    const ok = await showConfirm('Hapus Riwayat', `Hapus catatan nota #${id}?`)
    if (!ok) return
    fetch(`${API}/api/orders/${id}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(data => { showToast(data.message, 'success'); fetchOrders() })
      .catch(() => showToast('Gagal menghapus riwayat', 'error'))
  }

  const getImageUrl = (gambarName) => {
    if (!gambarName || gambarName === 'default.jpg') return `${API}/uploads/default.jpg`
    if (!gambarName.includes('-') && (gambarName === 'ip11.jpg' || gambarName === 'download.jpeg')) return `/images/${gambarName}`
    return `${API}/uploads/${gambarName}`
  }

  // ── Filter + Sort produk customer ────────────────────────────
  const filteredProducts = products
    .filter(p => {
      const q = searchQuery.toLowerCase()
      const matchSearch = p.nama_produk.toLowerCase().includes(q) || p.deskripsi.toLowerCase().includes(q)
      const matchCat = activeCategory === 'semua' || p.category_id?.toString() === activeCategory
      return matchSearch && matchCat
    })
    .sort((a, b) => {
      if (sortKatalog === 'harga_asc')  return a.harga - b.harga
      if (sortKatalog === 'harga_desc') return b.harga - a.harga
      if (sortKatalog === 'nama_asc')   return a.nama_produk.localeCompare(b.nama_produk)
      return b.id - a.id
    })

  // ── Filter produk untuk Kasir Admin (POS) ─────────────────────
  const posFilteredProducts = products
    .filter(p => {
      const q = posSearch.toLowerCase().trim()
      const matchSearch = !q ||
        p.nama_produk.toLowerCase().includes(q) ||
        p.deskripsi.toLowerCase().includes(q) ||
        p.harga.toString().includes(q)
      const matchCat = posCategory === 'semua' || p.category_id?.toString() === posCategory
      return matchSearch && matchCat
    })
    .sort((a, b) => {
      // Produk yang masih ada stok tampil lebih dulu
      if ((a.stok > 0) !== (b.stok > 0)) return a.stok > 0 ? -1 : 1
      return a.nama_produk.localeCompare(b.nama_produk)
    })

  const posTotalItems = posCart.reduce((s, i) => s + i.quantity, 0)
  const posTotalPrice = posCart.reduce((s, i) => s + (i.harga * i.quantity), 0)

  // ── Filter & sort inventaris admin ────────────────────────────
  const adminFilteredProducts = products
    .filter(p => {
      const q = adminProductSearch.toLowerCase()
      const matchSearch = p.nama_produk.toLowerCase().includes(q) || p.deskripsi.toLowerCase().includes(q) || p.harga.toString().includes(q)
      const matchCat = adminCategoryFilter === 'semua' || p.category_id?.toString() === adminCategoryFilter
      const matchStock = adminStockFilter === 'semua' ? true
        : adminStockFilter === 'habis' ? p.stok === 0
        : adminStockFilter === 'menipis' ? (p.stok > 0 && p.stok < 5)
        : p.stok >= 5
      return matchSearch && matchCat && matchStock
    })
    .sort((a, b) => {
      if (adminSortBy === 'harga_asc')  return a.harga - b.harga
      if (adminSortBy === 'harga_desc') return b.harga - a.harga
      if (adminSortBy === 'stok_asc')   return a.stok - b.stok
      if (adminSortBy === 'stok_desc')  return b.stok - a.stok
      if (adminSortBy === 'nama_asc')   return a.nama_produk.localeCompare(b.nama_produk)
      return b.id - a.id
    })

  const totalCart  = cart.reduce((t, i) => t + i.quantity, 0)
  const totalBayar = cart.reduce((t, i) => t + (i.harga * i.quantity), 0)

  // ── Hitung & Kelompokkan Order Berdasarkan Hari Ini / Kemarin / Periode ──
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOf7DaysAgo = new Date(startOfToday)
  startOf7DaysAgo.setDate(startOfToday.getDate() - 6)

  const totalPendingAll = orders.filter(o => o.status_pembayaran === 'pending').length

  const todayOrders = orders.filter(o => getDateCategory(o.tanggal).type === 'today')
  const yesterdayOrders = orders.filter(o => getDateCategory(o.tanggal).type === 'yesterday')
  const weekOrders = orders.filter(o => new Date(o.tanggal) >= startOf7DaysAgo)

  const ordersByPeriod =
    orderDateFilter === 'today' ? todayOrders :
    orderDateFilter === 'yesterday' ? yesterdayOrders :
    orderDateFilter === 'week' ? weekOrders :
    orders

  const periodLabelText =
    orderDateFilter === 'today' ? 'Hari Ini' :
    orderDateFilter === 'yesterday' ? 'Kemarin' :
    orderDateFilter === 'week' ? '7 Hari Terakhir' :
    'Semua Waktu'

  const omsetPeriode = ordersByPeriod
    .filter(o => o.status_pembayaran === 'success')
    .reduce((s, o) => s + o.total_bayar, 0)

  const pendingPeriodeCount = ordersByPeriod.filter(o => o.status_pembayaran === 'pending').length
  const pesananDiantarPeriode = ordersByPeriod.filter(o => /\[(SUDAH )?DIANTAR:/i.test(o.detail_produk || ''))
  const belumDiantarCount = pesananDiantarPeriode.filter(o => /\[DIANTAR:/i.test(o.detail_produk || '')).length
  const sudahDiantarCount = pesananDiantarPeriode.filter(o => /\[SUDAH DIANTAR:/i.test(o.detail_produk || '')).length

  const displayedOrders = ordersByPeriod.filter(o => {
    if (filterPendingOnly && o.status_pembayaran !== 'pending') return false
    if (filterDiantarOnly && !/\[(SUDAH )?DIANTAR:/i.test(o.detail_produk || '')) return false
    return true
  })

  const groupedOrders = displayedOrders.reduce((groups, order) => {
    const info = getDateCategory(order.tanggal)
    let group = groups.find(g => g.key === info.key)
    if (!group) {
      group = { key: info.key, type: info.type, label: info.label, items: [], subtotal: 0 }
      groups.push(group)
    }
    group.items.push(order)
    if (order.status_pembayaran === 'success') {
      group.subtotal += order.total_bayar
    }
    return groups
  }, [])

  const selectedOrder = orders.find(o => o.id === selectedOrderId) || null

  // ════════════════════════════════════════════════════════════
  // RENDER
  // ════════════════════════════════════════════════════════════
  return (
    <>
      {/* AREA STRUK KHUSUS PRINT */}
      <ReceiptPrintArea receipt={receiptData} />

      <div className="container no-print">
        <Toast toasts={toasts} />
        <ConfirmDialog confirm={confirm} onYes={handleConfirmYes} onNo={handleConfirmNo} />

        {/* NAVBAR */}
        <nav className="navbar">
          <span className="nav-brand">⚡ MS-Elektronik</span>
          <div className="nav-actions">
            {isLoggedIn ? (
              <div className="user-info">
                <span className="badge-admin">Mode: Admin Terverifikasi</span>
                <button className="btn-logout" onClick={handleLogout}>Logout</button>
              </div>
            ) : (
              <div className="user-info">
                <span className="badge-customer">Mode: Customer (Public)</span>
                <button className="btn-login-nav" onClick={() => setShowLoginModal(true)}>🔒 Login Admin</button>
              </div>
            )}
          </div>
        </nav>

        {/* SHOP HEADER */}
        <header className="shop-header">
          <div>
            <h1>⚡ Toko MS Elektronik</h1>
            <p className="subtitle">Komponen &amp; Alat Elektronik — Resistor, Kapasitor, Arduino, Sensor, Solder &amp; Lebih</p>
          </div>
          {role === 'customer' && (
            <div className="cart-badge-click" onClick={() => setShowCartModal(true)}>
              🛒 Keranjang: <strong>{totalCart} Item</strong>
            </div>
          )}
        </header>

        {/* ── ADMIN VIEW ── */}
        {role === 'admin' && isLoggedIn ? (
          <div className="admin-view">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
              <button className="btn-back" style={{ marginBottom: 0 }} onClick={handleLogout}>← Kembali ke Halaman Toko</button>
              <div className="admin-nav-tabs" style={{ flexWrap: 'wrap' }}>
                <button className={`tab-link ${adminTab === 'kasir' ? 'active' : ''}`} onClick={() => setAdminTab('kasir')}>
                  🖥️ Kasir Toko (Beli Langsung)
                </button>
                <button className={`tab-link ${adminTab === 'produk' ? 'active' : ''}`} onClick={() => setAdminTab('produk')}>
                  📦 Kelola Inventaris
                </button>
                <button className={`tab-link ${adminTab === 'riwayat' ? 'active' : ''}`} onClick={() => setAdminTab('riwayat')}>
                  📋 Laporan Penjualan ({orders.length})
                  {totalPendingAll > 0 && (
                    <span style={{
                      marginLeft: '6px', background: '#ef4444', color: '#fff',
                      padding: '2px 7px', borderRadius: '99px', fontSize: '11px', fontWeight: '800'
                    }}>
                      {totalPendingAll} Baru
                    </span>
                  )}
                </button>
              </div>
            </div>

            {adminTab === 'kasir' ? (
              /* ── TAB KASIR ADMIN (POINT OF SALE UNTUK PEMBELI LANGSUNG DI TOKO) ── */
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.55fr) minmax(320px, 1fr)', gap: '22px', alignItems: 'start' }}>
                {/* KOLOM KIRI: CARI BARANG CEPAT */}
                <div className="admin-products-list" style={{ margin: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                    <div>
                      <h2 style={{ margin: 0 }}>🔍 Cari &amp; Pilih Barang (Kasir)</h2>
                      <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                        Ketik nama/harga barang lalu klik kartu produk untuk menambahkan ke transaksi langsung.
                      </p>
                    </div>
                    <span style={{ background: '#eef2ff', color: '#4338ca', padding: '5px 11px', borderRadius: '8px', fontSize: '12px', fontWeight: '800' }}>
                      {posFilteredProducts.length} Produk
                    </span>
                  </div>

                  {/* INPUT PENCARIAN CEPAT + TOMBOL RESET */}
                  <div style={{ position: 'relative', marginBottom: '12px' }}>
                    <input
                      type="text"
                      placeholder="🔎 Ketik nama komponen / harga (Tekan Enter jika 1 hasil untuk langsung tambah)..."
                      value={posSearch}
                      onChange={e => setPosSearch(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && posFilteredProducts.length === 1 && posFilteredProducts[0].stok > 0) {
                          e.preventDefault()
                          addToPosCart(posFilteredProducts[0])
                          setPosSearch('')
                        }
                      }}
                      style={{
                        width: '100%', padding: '12px 38px 12px 14px', borderRadius: '11px',
                        border: '2px solid #6366f1', fontSize: '14px', fontWeight: '600',
                        boxSizing: 'border-box', background: '#f8fafc'
                      }}
                    />
                    {posSearch && (
                      <button
                        type="button"
                        onClick={() => setPosSearch('')}
                        style={{
                          position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                          background: '#cbd5e1', border: 'none', borderRadius: '50%', width: '22px', height: '22px',
                          cursor: 'pointer', fontWeight: '800', color: '#1e293b'
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {/* FILTER KATEGORI CEPAT */}
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
                    <button
                      type="button"
                      onClick={() => setPosCategory('semua')}
                      style={{
                        padding: '5px 11px', borderRadius: '8px', fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                        border: posCategory === 'semua' ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
                        background: posCategory === 'semua' ? '#4f46e5' : '#fff',
                        color: posCategory === 'semua' ? '#fff' : '#475569'
                      }}
                    >
                      Semua
                    </button>
                    {categories.map(cat => {
                      const active = posCategory === cat.id.toString()
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setPosCategory(cat.id.toString())}
                          style={{
                            padding: '5px 11px', borderRadius: '8px', fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                            border: active ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
                            background: active ? '#4f46e5' : '#fff',
                            color: active ? '#fff' : '#475569'
                          }}
                        >
                          {cat.nama_kategori}
                        </button>
                      )
                    })}
                  </div>

                  {/* GRID KATALOG KASIR */}
                  <div style={{
                    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                    gap: '10px', maxHeight: '540px', overflowY: 'auto', paddingRight: '4px'
                  }}>
                    {posFilteredProducts.length === 0 ? (
                      <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '32px', color: '#64748b' }}>
                        ⚠️ Barang tidak ditemukan.
                      </div>
                    ) : (
                      posFilteredProducts.map(prod => {
                        const inCart = posCart.find(i => i.id === prod.id)
                        const habis = prod.stok === 0
                        return (
                          <div
                            key={prod.id}
                            onClick={() => !habis && addToPosCart(prod)}
                            style={{
                              border: inCart ? '2px solid #10b981' : '1.5px solid #e2e8f0',
                              borderRadius: '12px', padding: '10px',
                              background: habis ? '#f8fafc' : inCart ? '#f0fdf4' : '#ffffff',
                              opacity: habis ? 0.55 : 1,
                              cursor: habis ? 'not-allowed' : 'pointer',
                              display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                              transition: 'all 0.12s ease', position: 'relative'
                            }}
                          >
                            {inCart && (
                              <span style={{
                                position: 'absolute', top: '8px', right: '8px',
                                background: '#10b981', color: '#fff', fontSize: '11px', fontWeight: '800',
                                padding: '2px 8px', borderRadius: '99px'
                              }}>
                                {inCart.quantity}x
                              </span>
                            )}
                            <div>
                              <img
                                src={getImageUrl(prod.gambar)}
                                alt={prod.nama_produk}
                                style={{ width: '100%', height: '82px', objectFit: 'contain', borderRadius: '8px', background: '#f8fafc', marginBottom: '8px' }}
                              />
                              <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#0f172a', lineHeight: '1.35', marginBottom: '4px' }}>
                                {prod.nama_produk}
                              </div>
                            </div>
                            <div style={{ marginTop: '6px' }}>
                              <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#059669', fontVariantNumeric: 'tabular-nums' }}>
                                Rp {prod.harga.toLocaleString('id-ID')}
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                                <span style={{
                                  fontSize: '11px', fontWeight: '700',
                                  color: habis ? '#dc2626' : prod.stok < 5 ? '#d97706' : '#64748b'
                                }}>
                                  {habis ? 'Stok Habis' : `Stok: ${prod.stok}`}
                                </span>
                                {!habis && (
                                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#4f46e5' }}>+ Tambah</span>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>

                {/* KOLOM KANAN: KERANJANG KASIR & PEMBAYARAN LANGSUNG */}
                <div className="form-card" style={{ margin: 0, position: 'sticky', top: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <h2 style={{ margin: 0 }}>🧾 Keranjang Kasir ({posTotalItems})</h2>
                    {posCart.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPosCart([])}
                        style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '4px 10px', borderRadius: '7px', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer' }}
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>

                  {/* LIST ITEM DI KERANJANG KASIR */}
                  <div style={{ maxHeight: '240px', overflowY: 'auto', marginBottom: '14px', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '8px', background: '#f8fafc' }}>
                    {posCart.length === 0 ? (
                      <p style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '24px 8px', margin: 0 }}>
                        Belum ada barang dipilih.<br />Klik produk di sebelah kiri untuk menambahkan.
                      </p>
                    ) : (
                      posCart.map(item => (
                        <div key={item.id} style={{
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px',
                          background: '#fff', padding: '8px 10px', borderRadius: '8px', marginBottom: '6px',
                          border: '1px solid #e2e8f0'
                        }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.nama_produk}
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#059669', fontWeight: '700' }}>
                              Rp {(item.harga * item.quantity).toLocaleString('id-ID')}
                              <span style={{ color: '#94a3b8', fontWeight: '500' }}> (@{item.harga.toLocaleString('id-ID')})</span>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <button type="button" onClick={() => decreasePosQty(item.id)} className="btn-qty" style={{ width: '26px', height: '26px' }}>-</button>
                            <span style={{ fontSize: '12.5px', fontWeight: '800', minWidth: '22px', textAlign: 'center' }}>{item.quantity}</span>
                            <button type="button" onClick={() => addToPosCart(item)} className="btn-qty" style={{ width: '26px', height: '26px' }}>+</button>
                            <button type="button" onClick={() => removeFromPosCart(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px' }}>🗑️</button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* DATA PEMBELI OPSIONAL */}
                  <div className="form-group" style={{ marginBottom: '10px' }}>
                    <label style={{ fontSize: '12px' }}>Nama Pembeli (Opsional)</label>
                    <input
                      type="text"
                      placeholder="Default: Pelanggan Toko (Walk-in)"
                      value={posBuyerName}
                      onChange={e => setPosBuyerName(e.target.value)}
                      style={{ padding: '9px 12px', fontSize: '13px' }}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: '12px' }}>
                    <label style={{ fontSize: '12px' }}>No. HP / WhatsApp (Opsional)</label>
                    <input
                      type="tel"
                      placeholder="Contoh: 08123456789"
                      value={posBuyerPhone}
                      onChange={e => setPosBuyerPhone(e.target.value)}
                      style={{ padding: '9px 12px', fontSize: '13px' }}
                    />
                  </div>

                  {/* PILIH METODE PEMBAYARAN */}
                  <div style={{ marginBottom: '14px' }}>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '6px', color: '#334155' }}>
                      Metode Pembayaran
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => setPosPayMethod('cash')}
                        style={{
                          padding: '9px', borderRadius: '9px', fontWeight: '800', fontSize: '12.5px', cursor: 'pointer',
                          border: posPayMethod === 'cash' ? '2px solid #4f46e5' : '1.5px solid #cbd5e1',
                          background: posPayMethod === 'cash' ? '#eef2ff' : '#fff',
                          color: posPayMethod === 'cash' ? '#4338ca' : '#475569'
                        }}
                      >
                        💵 Tunai (Cash)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPosPayMethod('qris')}
                        style={{
                          padding: '9px', borderRadius: '9px', fontWeight: '800', fontSize: '12.5px', cursor: 'pointer',
                          border: posPayMethod === 'qris' ? '2px solid #4f46e5' : '1.5px solid #cbd5e1',
                          background: posPayMethod === 'qris' ? '#eef2ff' : '#fff',
                          color: posPayMethod === 'qris' ? '#4338ca' : '#475569'
                        }}
                      >
                        📱 QRIS
                      </button>
                    </div>
                  </div>

                  {/* TOTAL TAGIHAN */}
                  <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '12px 14px', borderRadius: '10px', background: '#ecfdf5',
                    border: '1px solid #a7f3d0', marginBottom: '14px'
                  }}>
                    <span style={{ fontSize: '13px', fontWeight: '800', color: '#065f46' }}>TOTAL BAYAR:</span>
                    <span style={{ fontSize: '20px', fontWeight: '900', color: '#059669', fontVariantNumeric: 'tabular-nums' }}>
                      Rp {posTotalPrice.toLocaleString('id-ID')}
                    </span>
                  </div>

                  {/* TOMBOL SIMPAN LUNAS */}
                  <button
                    type="button"
                    className="btn-submit"
                    disabled={posSubmitting || posCart.length === 0}
                    onClick={() => handlePosCheckout(true)}
                    style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', marginBottom: '8px' }}
                  >
                    {posSubmitting ? '⏳ Menyimpan...' : '🖨️ Simpan Lunas & Cetak Struk'}
                  </button>

                  <button
                    type="button"
                    disabled={posSubmitting || posCart.length === 0}
                    onClick={() => handlePosCheckout(false)}
                    style={{
                      width: '100%', padding: '10px', borderRadius: '10px',
                      border: '1.5px solid #cbd5e1', background: '#f8fafc',
                      color: '#334155', fontWeight: '800', fontSize: '13px', cursor: 'pointer'
                    }}
                  >
                    ✅ Simpan Lunas Tanpa Cetak
                  </button>
                </div>
              </div>
            ) : adminTab === 'produk' ? (
              <div className="admin-grid-layout">
                {/* FORM PRODUK */}
                <div className="form-card">
                  <h2>{editingId ? '✏️ Edit Data Produk' : 'Tambah Produk Baru'}</h2>
                  <form onSubmit={handleSubmit}>
                    <div className="form-group">
                      <label>Nama Produk</label>
                      <input type="text" name="nama_produk" value={formData.nama_produk} onChange={handleChange} required />
                    </div>
                    <div className="form-group">
                      <label>Deskripsi</label>
                      <textarea name="deskripsi" value={formData.deskripsi} onChange={handleChange} required />
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label>Harga (Rp)</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          name="harga"
                          placeholder="Contoh: 30.000"
                          value={formData.harga}
                          onChange={handleChange}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label>Stok</label>
                        <input type="number" name="stok" value={formData.stok} onChange={handleChange} required />
                      </div>
                    </div>
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '7px' }}>
                        <label style={{ margin: 0 }}>Kategori Produk</label>
                        <button type="button" onClick={() => setShowCategoryModal(true)}
                          style={{ background: '#e0e7ff', color: '#4338ca', border: 'none', padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: '800', cursor: 'pointer' }}>
                          ⚙️ Edit / Tambah Kategori
                        </button>
                      </div>
                      <select name="category_id" value={formData.category_id} onChange={handleChange}
                        style={{ width: '100%', padding: '11px', borderRadius: '10px', border: '1.5px solid #cbd5e1', backgroundColor: '#f8fafc', fontWeight: '600' }}>
                        {categories.map(cat => <option key={cat.id} value={cat.id}>{cat.nama_kategori}</option>)}
                      </select>
                    </div>
                    <div className="form-group" style={{ marginTop: '15px' }}>
                      <label>Upload Gambar Baru {editingId && '(Kosongkan jika tidak ingin ganti)'}</label>
                      <input id="fileInput" type="file" accept="image/*" onChange={handleFileChange} />
                    </div>
                    <button type="submit" className="btn-submit" style={{ marginTop: '10px' }}>
                      {editingId ? 'Simpan Perubahan Data' : 'Simpan & Upload Produk'}
                    </button>
                    {editingId && <button type="button" className="btn-cancel" onClick={cancelEdit}>Batal Edit</button>}
                  </form>
                </div>

                {/* TABEL INVENTARIS */}
                <div className="admin-products-list">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                    <h2 style={{ margin: 0 }}>Kelola Inventaris ({products.length})</h2>
                    <div className="search-box-container" style={{ width: '220px' }}>
                      <input type="text" placeholder="🔍 Cari produk / harga..."
                        value={adminProductSearch} onChange={e => setAdminProductSearch(e.target.value)}
                        className="search-input-dashboard" style={{ padding: '8px 30px 8px 12px', fontSize: '12.5px' }} />
                      {adminProductSearch && <button className="btn-clear-search" onClick={() => setAdminProductSearch('')}>×</button>}
                    </div>
                  </div>

                  <div className="admin-filter-bar">
                    <div className="filter-select-group">
                      <span className="filter-label">Kategori:</span>
                      <select value={adminCategoryFilter} onChange={e => setAdminCategoryFilter(e.target.value)} className="admin-select-filter">
                        <option value="semua">Semua Kategori</option>
                        {categories.map(cat => <option key={cat.id} value={cat.id.toString()}>{cat.nama_kategori}</option>)}
                      </select>
                    </div>
                    <div className="filter-select-group">
                      <span className="filter-label">Stok:</span>
                      <select value={adminStockFilter} onChange={e => setAdminStockFilter(e.target.value)} className="admin-select-filter">
                        <option value="semua">Semua Stok</option>
                        <option value="habis">🔴 Habis (0)</option>
                        <option value="menipis">🟡 Menipis (&lt; 5)</option>
                        <option value="tersedia">🟢 Tersedia (≥ 5)</option>
                      </select>
                    </div>
                    <div className="filter-select-group">
                      <span className="filter-label">Urutkan:</span>
                      <select value={adminSortBy} onChange={e => setAdminSortBy(e.target.value)} className="admin-select-filter">
                        <option value="terbaru">⚡ Terbaru</option>
                        <option value="harga_asc">💵 Harga: Rendah→Tinggi</option>
                        <option value="harga_desc">💰 Harga: Tinggi→Rendah</option>
                        <option value="stok_asc">📉 Stok: Paling Sedikit</option>
                        <option value="stok_desc">📈 Stok: Paling Banyak</option>
                        <option value="nama_asc">🔤 Nama A–Z</option>
                      </select>
                    </div>
                  </div>

                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Gambar</th>
                          <th>Nama Produk</th>
                          <th>Harga</th>
                          <th>Stok</th>
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adminFilteredProducts.length === 0 ? (
                          <tr><td colSpan="5" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>⚠️ Tidak ada produk sesuai filter.</td></tr>
                        ) : (
                          adminFilteredProducts.map(product => (
                            <tr key={product.id}>
                              <td>
                                <img src={getImageUrl(product.gambar)} alt="" className="admin-thumb-click"
                                  onClick={() => setPreviewImage(getImageUrl(product.gambar))} />
                              </td>
                              <td>
                                <strong className="admin-product-name-click"
                                  onClick={() => setDetailProduct(product)}>{product.nama_produk}</strong>
                              </td>
                              <td style={{ fontVariantNumeric: 'tabular-nums' }}>Rp {product.harga.toLocaleString('id-ID')}</td>
                              <td>
                                <span style={{
                                  padding: '4px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: '700',
                                  backgroundColor: product.stok === 0 ? '#fee2e2' : product.stok < 5 ? '#fef3c7' : '#d1fae5',
                                  color: product.stok === 0 ? '#dc2626' : product.stok < 5 ? '#d97706' : '#047857'
                                }}>
                                  {product.stok === 0 ? 'Habis' : `${product.stok} pcs`}
                                </span>
                              </td>
                              <td>
                                <div style={{ display: 'flex', gap: '6px' }}>
                                  <button className="btn-edit" onClick={() => startEdit(product)}>✏️ Edit</button>
                                  <button className="btn-delete" onClick={() => deleteProduct(product.id, product.nama_produk)}>🗑️ Hapus</button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              /* ── LAPORAN PENJUALAN (DENGAN VALIDASI ADMIN + FILTER HARI) ── */
              <div className="admin-products-list" style={{ width: '100%', boxSizing: 'border-box' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <h2 style={{ margin: '0 0 6px' }}>📋 Laporan Penjualan &amp; Validasi Pesanan</h2>
                    <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '14px' }}>
                      Pesanan baru dari web masuk dengan status <strong>Menunggu Validasi</strong>. Transaksi langsung di toko dapat diinput lewat tab <strong>🖥️ Kasir Toko</strong>.
                    </p>
                  </div>

                  {/* TAB FILTER PERIODE */}
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', background: '#f1f5f9', padding: '5px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                    {[
                      { id: 'today', label: `📅 Hari Ini (${todayOrders.length})` },
                      { id: 'yesterday', label: `⏪ Kemarin (${yesterdayOrders.length})` },
                      { id: 'week', label: `📆 7 Hari (${weekOrders.length})` },
                      { id: 'all', label: `📋 Semua (${orders.length})` }
                    ].map(tab => {
                      const active = orderDateFilter === tab.id
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => { setOrderDateFilter(tab.id); setFilterDiantarOnly(false); setFilterPendingOnly(false) }}
                          style={{
                            padding: '8px 14px', borderRadius: '9px', border: 'none',
                            fontSize: '12.5px', fontWeight: '800', cursor: 'pointer',
                            background: active ? '#4f46e5' : 'transparent',
                            color: active ? '#ffffff' : '#475569',
                            boxShadow: active ? '0 3px 10px rgba(79,70,229,0.28)' : 'none',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {tab.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* KARTU RINGKASAN SESUAI PERIODE */}
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '24px' }}>
                  <div style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', padding: '16px 24px', borderRadius: '12px', boxShadow: '0 4px 15px rgba(16,185,129,0.2)', minWidth: '210px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', opacity: 0.92 }}>
                      💰 Omset Lunas ({periodLabelText})
                    </span>
                    <h2 style={{ margin: '4px 0 0 0', fontSize: '24px', fontWeight: '800', fontVariantNumeric: 'tabular-nums', color: 'white' }}>
                      Rp {omsetPeriode.toLocaleString('id-ID')}
                    </h2>
                  </div>

                  <div
                    onClick={() => { setFilterPendingOnly(prev => !prev); setFilterDiantarOnly(false) }}
                    title="Klik untuk filter khusus pesanan menunggu validasi"
                    style={{
                      background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                      color: 'white', padding: '16px 24px', borderRadius: '12px',
                      boxShadow: '0 4px 15px rgba(239,68,68,0.25)', minWidth: '200px',
                      cursor: 'pointer', outline: filterPendingOnly ? '3px solid #fecaca' : 'none'
                    }}
                  >
                    <span style={{ fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', opacity: 0.95 }}>
                      ⏳ Perlu Validasi {filterPendingOnly ? '(Filter Aktif)' : ''}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '4px' }}>
                      <h2 style={{ margin: 0, fontSize: '24px', fontWeight: '800', color: 'white' }}>{pendingPeriodeCount}</h2>
                      <span style={{ fontSize: '12px', fontWeight: '700', opacity: 0.92 }}>Pesanan Pending</span>
                    </div>
                  </div>

                  <div
                    onClick={() => { setFilterDiantarOnly(prev => !prev); setFilterPendingOnly(false) }}
                    title="Klik untuk filter khusus pesanan diantar pada periode ini"
                    style={{
                      background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                      color: 'white', padding: '16px 24px', borderRadius: '12px',
                      boxShadow: '0 4px 15px rgba(245,158,11,0.25)', minWidth: '215px',
                      cursor: 'pointer', outline: filterDiantarOnly ? '3px solid #fde68a' : 'none'
                    }}
                  >
                    <span style={{ fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', opacity: 0.95 }}>
                      🚚 Pesanan Diantar {filterDiantarOnly ? '(Filter Aktif)' : ''}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', marginTop: '4px' }}>
                      <h2 style={{ margin: 0, fontSize: '24px', fontWeight: '800', color: 'white' }}>{belumDiantarCount}</h2>
                      <span style={{ fontSize: '12px', fontWeight: '700', opacity: 0.92 }}>
                        Belum • {sudahDiantarCount} Sudah
                      </span>
                    </div>
                  </div>
                </div>

                {(filterDiantarOnly || filterPendingOnly) && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fffbeb', border: '1px solid #fde68a', padding: '10px 14px', borderRadius: '10px', marginBottom: '14px', fontSize: '13px', color: '#92400e' }}>
                    <span>
                      Menampilkan filter khusus <strong>{filterPendingOnly ? 'Pesanan Menunggu Validasi' : 'Pesanan Diantar'}</strong> ({displayedOrders.length} transaksi).
                    </span>
                    <button
                      type="button"
                      onClick={() => { setFilterDiantarOnly(false); setFilterPendingOnly(false) }}
                      style={{ background: '#f59e0b', color: 'white', border: 'none', padding: '5px 12px', borderRadius: '7px', fontWeight: '700', fontSize: '12px', cursor: 'pointer' }}
                    >
                      Tampilkan Semua
                    </button>
                  </div>
                )}

                <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th style={{ width: '75px' }}>ID Nota</th>
                        <th style={{ width: '110px' }}>Jam</th>
                        <th style={{ width: '165px' }}>Pembeli</th>
                        <th>Daftar Barang &amp; Pengiriman</th>
                        <th style={{ width: '145px', textAlign: 'center' }}>Status Validasi</th>
                        <th style={{ width: '125px', textAlign: 'right' }}>Total</th>
                        <th style={{ width: '175px', textAlign: 'center' }}>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupedOrders.length === 0 ? (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center', padding: '36px 0', color: 'var(--text-muted)' }}>
                            📭 Tidak ada transaksi pada periode <strong>{periodLabelText}</strong>.
                          </td>
                        </tr>
                      ) : (
                        groupedOrders.map(group => (
                          <>
                            {/* HEADER PEMISAH TANGGAL */}
                            <tr key={`header-${group.key}`}>
                              <td
                                colSpan="7"
                                style={{
                                  background: group.type === 'today' ? '#eef2ff' : group.type === 'yesterday' ? '#fefce8' : '#f1f5f9',
                                  color: group.type === 'today' ? '#3730a3' : group.type === 'yesterday' ? '#854d0e' : '#334155',
                                  padding: '10px 14px',
                                  borderTop: '2px solid #cbd5e1',
                                  borderBottom: '1px solid #cbd5e1'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                  <strong style={{ fontSize: '13px', letterSpacing: '0.2px' }}>{group.label}</strong>
                                  <span style={{ fontSize: '12px', fontWeight: '800' }}>
                                    {group.items.length} Transaksi • Omset Lunas: Rp {group.subtotal.toLocaleString('id-ID')}
                                  </span>
                                </div>
                              </td>
                            </tr>

                            {/* DAFTAR TRANSAKSI DI HARI TERSEBUT */}
                            {group.items.map(order => {
                              const parsed = parseOrderDetails(order.detail_produk)
                              const orderDate = new Date(order.tanggal)
                              const isPending = order.status_pembayaran === 'pending'
                              const isApproved = order.status_pembayaran === 'success'

                              return (
                                <tr
                                  key={order.id}
                                  style={{
                                    verticalAlign: 'top',
                                    backgroundColor: isPending ? '#fffbeb' : undefined
                                  }}
                                >
                                  <td><span className="order-id-badge">#{order.id}</span></td>
                                  <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                    <strong style={{ color: '#334155', display: 'block', fontSize: '13px' }}>
                                      {orderDate.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
                                    </strong>
                                    <span>{orderDate.toLocaleDateString('id-ID')}</span>
                                  </td>
                                  <td style={{ fontSize: '13px' }}>
                                    {order.nama_pembeli ? (
                                      <div>
                                        <strong style={{ color: '#0f172a' }}>{order.nama_pembeli}</strong>
                                        {order.no_hp_pembeli && (
                                          <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                                            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>📞 {order.no_hp_pembeli}</span>
                                            <a
                                              href={buildCustomerWaUrl(order)}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              title="Kirim notifikasi WhatsApp ke pembeli"
                                              style={{
                                                display: 'inline-flex', alignItems: 'center', gap: '4px',
                                                padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '800',
                                                background: '#dcfce7', color: '#15803d', border: '1px solid #86efac',
                                                textDecoration: 'none'
                                              }}
                                            >
                                              💬 Chat WA
                                            </a>
                                          </div>
                                        )}
                                      </div>
                                    ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                                  </td>
                                  <td>
                                    {(parsed.bayar || parsed.kirim) && (
                                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '8px' }}>
                                        {parsed.bayar && (
                                          <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '800', background: '#ede9fe', color: '#5b21b6' }}>
                                            💳 {parsed.bayar}
                                          </span>
                                        )}

                                        {(parsed.kirim === 'AMBIL DI TEMPAT' || parsed.kirim === 'KASIR TOKO') && (
                                          <span style={{
                                            padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '800',
                                            background: parsed.kirim === 'KASIR TOKO' ? '#e0e7ff' : '#f1f5f9',
                                            color: parsed.kirim === 'KASIR TOKO' ? '#3730a3' : '#334155'
                                          }}>
                                            {parsed.kirim === 'KASIR TOKO' ? '🖥️ KASIR TOKO' : '🏪 AMBIL DI TEMPAT'}
                                          </span>
                                        )}

                                        {parsed.kirim === 'DIANTAR' && (
                                          <>
                                            <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '800', background: '#dbeafe', color: '#1d4ed8' }}>
                                              📍 {parsed.alamat}
                                            </span>
                                            {isApproved && (
                                              <button
                                                type="button"
                                                onClick={() => handleToggleDelivery(order.id)}
                                                title="Klik untuk ubah status pengantaran"
                                                style={{
                                                  padding: '3px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: '800',
                                                  cursor: 'pointer', transition: 'all 0.15s ease',
                                                  background: parsed.delivered ? '#d1fae5' : '#fef3c7',
                                                  color: parsed.delivered ? '#047857' : '#b45309',
                                                  border: parsed.delivered ? '1px solid #6ee7b7' : '1px solid #fcd34d'
                                                }}
                                              >
                                                {parsed.delivered ? '✅ Sudah Diantar' : '⏳ Belum Diantar'}
                                              </button>
                                            )}
                                          </>
                                        )}
                                      </div>
                                    )}

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                      {parsed.items.map((item, idx) => (
                                        <div key={idx} style={{
                                          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                                          background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '7px',
                                          padding: '5px 10px', fontSize: '12.5px'
                                        }}>
                                          <span style={{ color: '#1e293b', fontWeight: '600' }}>• {item.nama}</span>
                                          {item.qty !== null && (
                                            <span style={{
                                              background: '#eef2ff', color: '#4338ca', fontWeight: '800',
                                              padding: '2px 8px', borderRadius: '5px', fontSize: '11.5px', whiteSpace: 'nowrap'
                                            }}>
                                              x{item.qty}
                                            </span>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </td>
                                  <td style={{ textAlign: 'center' }}>
                                    <StatusBadge status={order.status_pembayaran} />
                                    {isPending && (
                                      <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', marginTop: '6px' }}>
                                        <button
                                          type="button"
                                          onClick={() => handleValidateOrder(order.id, 'approve')}
                                          title="Validasi Lunas & Potong Stok"
                                          style={{
                                            padding: '4px 8px', borderRadius: '6px', border: 'none',
                                            background: '#10b981', color: '#fff', fontSize: '11px', fontWeight: '800', cursor: 'pointer'
                                          }}
                                        >
                                          ✅ Validasi
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleValidateOrder(order.id, 'reject')}
                                          title="Tolak Pesanan"
                                          style={{
                                            padding: '4px 7px', borderRadius: '6px', border: '1px solid #fca5a5',
                                            background: '#fee2e2', color: '#dc2626', fontSize: '11px', fontWeight: '800', cursor: 'pointer'
                                          }}
                                        >
                                          ✖
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                  <td style={{ textAlign: 'right', fontWeight: '800', color: isApproved ? '#059669' : '#64748b', fontVariantNumeric: 'tabular-nums' }}>
                                    Rp {order.total_bayar.toLocaleString('id-ID')}
                                  </td>
                                  <td style={{ textAlign: 'center' }}>
                                    <div style={{ display: 'flex', gap: '5px', justifyContent: 'center' }}>
                                      <button
                                        className="btn-edit"
                                        style={{ padding: '6px 9px', fontSize: '11px' }}
                                        onClick={() => setSelectedOrderId(order.id)}
                                        title="Buka Detail & Validasi"
                                      >
                                        📋 Detail
                                      </button>
                                      {isApproved && (
                                        <button
                                          type="button"
                                          onClick={() => triggerPrintReceipt(order)}
                                          title="Cetak Struk Transaksi"
                                          style={{
                                            padding: '6px 9px', fontSize: '11px', borderRadius: '8px',
                                            border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155',
                                            fontWeight: '700', cursor: 'pointer'
                                          }}
                                        >
                                          🖨️
                                        </button>
                                      )}
                                      <button
                                        className="btn-delete"
                                        style={{ padding: '6px 9px', fontSize: '11px' }}
                                        onClick={() => deleteOrderLog(order.id)}
                                        title="Hapus Riwayat"
                                      >
                                        🗑️
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              )
                            })}
                          </>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ── CUSTOMER VIEW ── */
          <div className="main-layout-full">
            <div className="katalog-header-row">
              <h2>Katalog Produk</h2>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="search-box-container">
                  <input type="text" placeholder="🔍 Cari nama / deskripsi komponen..."
                    value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                    className="search-input-dashboard" />
                  {searchQuery && <button className="btn-clear-search" onClick={() => setSearchQuery('')}>×</button>}
                </div>
                <select value={sortKatalog} onChange={e => setSortKatalog(e.target.value)} className="admin-select-filter">
                  <option value="terbaru">⚡ Terbaru</option>
                  <option value="harga_asc">💵 Harga Termurah</option>
                  <option value="harga_desc">💰 Harga Termahal</option>
                  <option value="nama_asc">🔤 Nama A–Z</option>
                </select>
              </div>
            </div>

            <div className="category-tabs-container">
              <button className={`category-tab-btn ${activeCategory === 'semua' ? 'active' : ''}`} onClick={() => setActiveCategory('semua')}>🌐 Semua</button>
              {categories.map(cat => (
                <button key={cat.id} className={`category-tab-btn ${activeCategory === cat.id.toString() ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat.id.toString())}>
                  {cat.nama_kategori}
                </button>
              ))}
            </div>

            {!isLoading && (
              <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', marginBottom: '12px', marginTop: '-8px' }}>
                Menampilkan <strong style={{ color: 'rgba(255,255,255,0.8)' }}>{filteredProducts.length}</strong> dari {products.length} produk
              </p>
            )}

            <div className="katalog-section">
              <div className="product-grid">
                {isLoading ? (
                  <ProductSkeleton />
                ) : filteredProducts.length === 0 ? (
                  <div className="no-products-found">
                    <p>⚠️ Produk tidak ditemukan.</p>
                  </div>
                ) : (
                  filteredProducts.map(product => (
                    <div key={product.id} className="product-card">
                      <div className="product-image-container dash-image-click"
                        onClick={() => setDetailProduct(product)} title="Klik untuk detail produk">
                        <img src={getImageUrl(product.gambar)} alt={product.nama_produk} className="product-img" />
                        {product.stok === 0 && <div className="stok-habis-overlay">Stok Habis</div>}
                      </div>
                      <h3 className="product-name-link" onClick={() => setDetailProduct(product)}>{product.nama_produk}</h3>
                      <p className="desc">{product.deskripsi}</p>
                      <div className="info">
                        <span className="price">Rp {product.harga.toLocaleString('id-ID')}</span>
                        <span className={`stock ${product.stok === 0 ? 'stock-habis' : product.stok < 5 ? 'stock-menipis' : ''}`}>
                          {product.stok === 0 ? 'Habis' : `Stok: ${product.stok}`}
                        </span>
                      </div>
                      <div className="action-buttons-row">
                        <button className="btn-buy-now" onClick={() => handleDirectBuy(product)} disabled={product.stok === 0}>⚡ Beli</button>
                        <button className="btn-add-cart" onClick={() => addToCart(product)} disabled={product.stok === 0}>+ Keranjang</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── MODAL DETAIL & VALIDASI PESANAN ── */}
        {selectedOrder && (
          <OrderDetailModal
            order={selectedOrder}
            onClose={() => setSelectedOrderId(null)}
            onToggleDelivery={handleToggleDelivery}
            onPrintReceipt={triggerPrintReceipt}
            onValidateOrder={handleValidateOrder}
          />
        )}

        {/* ── MODAL DETAIL PRODUK ── */}
        {detailProduct && (
          <ProductDetailModal product={detailProduct} onClose={() => setDetailProduct(null)}
            onAddToCart={addToCart} onBuy={handleDirectBuy} getImageUrl={getImageUrl} />
        )}

        {/* ── MODAL KELOLA KATEGORI ── */}
        {showCategoryModal && (
          <div className="image-modal-overlay" onClick={() => setShowCategoryModal(false)}>
            <div className="cart-modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '420px' }}>
              <button className="image-modal-close" onClick={() => setShowCategoryModal(false)}>×</button>
              <h3 style={{ marginTop: '5px', marginBottom: '16px', fontSize: '18px', fontWeight: '800' }}>🏷️ Kelola Daftar Kategori</h3>
              <form onSubmit={handleSaveCategory} style={{ marginBottom: '20px' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input type="text" placeholder="Nama Kategori..." value={categoryInput}
                    onChange={e => setCategoryInput(e.target.value)} required
                    style={{ flex: 1, padding: '10px 12px', border: '1.5px solid #cbd5e1', borderRadius: '10px', fontSize: '13px' }} />
                  <button type="submit" className="btn-submit" style={{ width: 'auto', padding: '10px 16px', fontSize: '13px' }}>
                    {editingCategoryId ? 'Ubah' : 'Tambah'}
                  </button>
                </div>
                {editingCategoryId && (
                  <button type="button" onClick={cancelEditCategory}
                    style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '12px', cursor: 'pointer', marginTop: '6px', textDecoration: 'underline' }}>
                    Batal Edit
                  </button>
                )}
              </form>
              <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
                {categories.map(cat => (
                  <div key={cat.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid #f1f5f9' }}>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: '#1e293b' }}>{cat.nama_kategori}</span>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button onClick={() => startEditCategory(cat)} className="btn-edit" style={{ padding: '4px 8px', fontSize: '11px' }}>✏️</button>
                      <button onClick={() => handleDeleteCategory(cat.id, cat.nama_kategori)} className="btn-delete" style={{ padding: '4px 8px', fontSize: '11px' }}>🗑️</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── MODAL PREVIEW GAMBAR ── */}
        {previewImage && (
          <div className="image-modal-overlay" onClick={() => setPreviewImage(null)}>
            <div className="image-modal-content" onClick={e => e.stopPropagation()}>
              <button className="image-modal-close" onClick={() => setPreviewImage(null)}>×</button>
              <img src={previewImage} alt="Preview" className="image-modal-view" />
            </div>
          </div>
        )}

        {/* ── MODAL LOGIN ADMIN ── */}
        {showLoginModal && (
          <div className="image-modal-overlay" onClick={() => setShowLoginModal(false)}>
            <div className="login-modal-content" onClick={e => e.stopPropagation()}>
              <button className="image-modal-close" onClick={() => setShowLoginModal(false)}>×</button>
              <h3 style={{ marginTop: '10px', marginBottom: '20px', textAlign: 'center' }}>🔒 Akses Masuk Admin</h3>
              <form onSubmit={handleLoginSubmit}>
                <div className="form-group">
                  <input type="text" placeholder="Username" value={loginInput.username}
                    onChange={e => setLoginInput({ ...loginInput, username: e.target.value })} required
                    style={{ width: '100%', padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', boxSizing: 'border-box', marginBottom: '12px' }} />
                </div>
                <div className="form-group">
                  <input type="password" placeholder="Password" value={loginInput.password}
                    onChange={e => setLoginInput({ ...loginInput, password: e.target.value })} required
                    style={{ width: '100%', padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', boxSizing: 'border-box', marginBottom: '20px' }} />
                </div>
                <button type="submit" className="btn-submit" disabled={loginLoading}>
                  {loginLoading ? '⏳ Memverifikasi...' : 'Login Admin'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ── MODAL KERANJANG CUSTOMER ── */}
        {showCartModal && (
          <div className="image-modal-overlay" onClick={() => setShowCartModal(false)}>
            <div className="cart-modal-content" onClick={e => e.stopPropagation()} style={{ maxHeight: '90vh', overflowY: 'auto' }}>
              <button className="image-modal-close" onClick={() => setShowCartModal(false)}>×</button>
              <h3 style={{ marginTop: '5px', marginBottom: '20px', textAlign: 'left', fontSize: '22px', fontWeight: '800' }}>🛒 Detail Keranjang Belanja</h3>

              {cart.length === 0 ? (
                <div className="empty-cart" style={{ margin: '10px 0' }}><p>Keranjang belanjaan Anda masih kosong.</p></div>
              ) : (
                <div className="cart-card-modal">
                  <div style={{ maxHeight: '200px', overflowY: 'auto', paddingRight: '5px' }}>
                    {cart.map(item => (
                      <div key={item.id} className="cart-item">
                        <div className="cart-item-info">
                          <img src={getImageUrl(item.gambar)} alt="" className="cart-item-img" />
                          <div className="cart-item-text">
                            <h4>{item.nama_produk}</h4>
                            <span className="cart-item-price">Rp {item.harga.toLocaleString('id-ID')}</span>
                          </div>
                        </div>
                        <div className="cart-item-actions">
                          <button type="button" onClick={() => decreaseQuantity(item.id)} className="btn-qty">-</button>
                          <span className="cart-qty-label">{item.quantity} Pcs</span>
                          <button type="button" onClick={() => addToCart(item)} className="btn-qty">+</button>
                          <button type="button" onClick={() => removeFromCart(item.id, item.nama_produk)} className="btn-remove-item-cart" title="Hapus">🗑️</button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <hr style={{ border: '0', borderTop: '1px dashed #e2e8f0', margin: '16px 0 12px 0' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-muted)' }}>Total Pembayaran:</span>
                    <span style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>Rp {totalBayar.toLocaleString('id-ID')}</span>
                  </div>

                  <div className="invoice-action-buttons">
                    {/* 1. DATA DIRI PEMBELI */}
                    <div className="pembeli-form">
                      <p className="pembeli-form-title">📋 Data Diri Pembeli</p>
                      <input type="text" placeholder="Nama Lengkap *" value={pembeli.nama}
                        onChange={e => setPembeli({ ...pembeli, nama: e.target.value })} className="pembeli-input" />
                      <input type="email" placeholder="Email *" value={pembeli.email}
                        onChange={e => setPembeli({ ...pembeli, email: e.target.value })} className="pembeli-input" />
                      <input type="tel" placeholder="No. HP / WhatsApp *" value={pembeli.no_hp}
                        onChange={e => setPembeli({ ...pembeli, no_hp: e.target.value })} className="pembeli-input" />
                    </div>

                    {/* 2. METODE PENGIRIMAN */}
                    <div className="metode-bayar-section" style={{ marginBottom: '14px' }}>
                      <p className="pembeli-form-title">📦 Metode Pengambilan / Pengiriman</p>
                      <div className="metode-bayar-grid">
                        <button type="button" className={`metode-bayar-btn ${metodeKirim === 'pickup' ? 'active' : ''}`} onClick={() => setMetodeKirim('pickup')}>
                          <span className="metode-icon">🏪</span>
                          <span className="metode-label">Ambil di Tempat</span>
                          <span className="metode-desc">Ambil langsung ke toko</span>
                        </button>
                        <button type="button" className={`metode-bayar-btn ${metodeKirim === 'delivery' ? 'active' : ''}`} onClick={() => setMetodeKirim('delivery')}>
                          <span className="metode-icon">🚚</span>
                          <span className="metode-label">Diantar (Kurir)</span>
                          <span className="metode-desc">Kirim ke alamat tujuan</span>
                        </button>
                      </div>

                      {metodeKirim === 'delivery' && (
                        <div style={{ marginTop: '10px' }}>
                          <textarea
                            rows="2"
                            placeholder="Masukkan Alamat Lengkap Pengiriman (Nama Jalan, No. Rumah, RT/RW, Patokan) *"
                            value={pembeli.alamat}
                            onChange={e => setPembeli({ ...pembeli, alamat: e.target.value })}
                            className="pembeli-input"
                            style={{ resize: 'vertical', minHeight: '64px' }}
                          />
                        </div>
                      )}
                    </div>

                    {/* 3. METODE PEMBAYARAN */}
                    <div className="metode-bayar-section">
                      <p className="pembeli-form-title">💳 Pilih Metode Pembayaran</p>
                      <div className="metode-bayar-grid">
                        <button type="button" className={`metode-bayar-btn ${metodeBayar === 'cash' ? 'active' : ''}`} onClick={() => setMetodeBayar('cash')}>
                          <span className="metode-icon">💵</span>
                          <span className="metode-label">Bayar Cash</span>
                          <span className="metode-desc">{metodeKirim === 'delivery' ? 'Bayar di tempat (COD)' : 'Bayar langsung di kasir'}</span>
                        </button>
                        <button type="button" className={`metode-bayar-btn ${metodeBayar === 'qris' ? 'active' : ''}`} onClick={() => setMetodeBayar('qris')}>
                          <span className="metode-icon">📱</span>
                          <span className="metode-label">Bayar QRIS</span>
                          <span className="metode-desc">Scan QRIS &amp; Konfirmasi</span>
                        </button>
                      </div>

                      {metodeBayar === 'qris' && (
                        <div style={{ textAlign: 'center', marginTop: '14px', padding: '14px', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                          <p style={{ margin: '0 0 8px', fontSize: '12.5px', fontWeight: '700', color: '#334155' }}>
                            Scan QRIS di bawah ini sesuai total tagihan:
                          </p>
                          <img
                            src="/images/qris.jpg"
                            alt="QRIS MS Elektronik"
                            style={{ width: '200px', height: '200px', objectFit: 'contain', borderRadius: '10px', border: '1px solid #e2e8f0', background: 'white', padding: '6px' }}
                          />
                          <p style={{ margin: '8px 0 0', fontSize: '11.5px', color: '#64748b' }}>
                            Setelah berhasil transfer, klik tombol ajukan pesanan di bawah.
                          </p>
                        </div>
                      )}
                    </div>

                    <button className="btn-checkout" style={{ width: '100%', marginTop: '14px' }}
                      onClick={handleCheckoutSubmit} disabled={isProcessingPayment || !metodeBayar || !metodeKirim}>
                      {isProcessingPayment ? '⏳ Mengirim Pesanan...'
                        : !metodeKirim ? '— Pilih Metode Pengambilan —'
                        : metodeBayar === 'cash' ? '📤 Ajukan Pesanan (Cash)'
                        : metodeBayar === 'qris' ? '📤 Ajukan & Konfirmasi Bayar QRIS'
                        : '— Pilih Metode Pembayaran —'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── MODAL MENUNGGU VALIDASI ADMIN (CUSTOMER) ── */}
        {paymentStatus && (
          <div className="image-modal-overlay" onClick={() => setPaymentStatus(null)}>
            <div className="cart-modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '430px', textAlign: 'center' }}>
              <button className="image-modal-close" onClick={() => setPaymentStatus(null)}>×</button>

              <div style={{ fontSize: '60px', marginBottom: '10px' }}>⏳</div>
              <span style={{
                display: 'inline-block', padding: '4px 12px', borderRadius: '99px',
                background: '#fef3c7', color: '#b45309', fontSize: '11.5px', fontWeight: '800',
                marginBottom: '8px'
              }}>
                NOTA #{lastReceipt?.id || '-'} • MENUNGGU VALIDASI
              </span>
              <h3 style={{ color: '#d97706', fontSize: '21px', fontWeight: '800', margin: '0 0 8px' }}>
                Pesanan Sedang Divalidasi Admin
              </h3>
              <p style={{ color: '#64748b', fontSize: '13.5px', lineHeight: '1.55', marginBottom: '18px' }}>
                Data pesanan Anda sudah masuk ke antrean sistem. Admin akan mengecek pembayaran &amp; memvalidasi pesanan Anda terlebih dahulu sebelum diproses.
              </p>

              {lastReceipt && (
                <a
                  href={buildStoreWaUrl(lastReceipt)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                    width: '100%', padding: '13px 16px', borderRadius: '10px', marginBottom: '10px',
                    background: '#25D366', color: '#ffffff', fontWeight: '800', fontSize: '14.5px',
                    textDecoration: 'none', boxShadow: '0 6px 18px rgba(37, 211, 102, 0.35)'
                  }}
                >
                  📲 Kirim Konfirmasi ke WA Admin
                </a>
              )}

              <button
                className="btn-checkout"
                style={{ width: '100%', marginTop: 0, background: '#475569', boxShadow: 'none' }}
                onClick={() => setPaymentStatus(null)}
              >
                Mengerti &amp; Tutup
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}

export default App