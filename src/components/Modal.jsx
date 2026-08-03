import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { registerOverlayBackHandler } from '../services/backNavigation.js';

export default function Modal({ isOpen, onClose, title, children }) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    return registerOverlayBackHandler(() => onCloseRef.current());
  }, [isOpen]);

  if (!isOpen) return null;

  const content = (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-handle" />
        
        {/* Header - Fixed */}
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button className="btn-icon btn-secondary close-btn" onClick={onClose} aria-label={`Tutup ${title}`}>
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
