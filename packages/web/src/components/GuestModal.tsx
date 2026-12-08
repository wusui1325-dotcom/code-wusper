import { AlertTriangle, ArrowRight, LogIn, X } from 'lucide-react';

interface GuestModalProps {
  open: boolean;
  onClose: () => void;
  onContinueGuest: () => void;
  onGoLogin: () => void;
}

export function GuestModal({ open, onClose, onContinueGuest, onGoLogin }: GuestModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <AlertTriangle size={18} strokeWidth={1.75} />
            </span>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>訪客模式提醒</h3>
          </div>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose} aria-label="關閉">
            <X size={17} strokeWidth={1.75} />
          </button>
        </div>

        <p style={{ margin: '0 0 22px', fontSize: 14, lineHeight: 1.65, color: 'var(--text-secondary)' }}>
          當前未登入，你可繼續開始，但數據容易丟失。訪客專案會暫存於本機瀏覽器 IndexedDB，隨時可登入同步至雲端。
        </p>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={onContinueGuest}>
            <ArrowRight size={15} strokeWidth={1.75} />
            繼續開始
          </button>
          <button type="button" className="btn btn-primary" onClick={onGoLogin}>
            <LogIn size={15} strokeWidth={1.75} />
            登入
          </button>
        </div>
      </div>
    </div>
  );
}
