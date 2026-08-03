import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, children }) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  if (!isOpen) return null;

  const content = (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-handle" />
        
        {/* Header - Fixed */}
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button className="btn-icon btn-secondary close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Body - Scrollable */}
        <div className="modal-body">
          {children}
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.getElementById('modal-root'));
}
