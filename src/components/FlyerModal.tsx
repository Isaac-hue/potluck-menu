import React from 'react';
import { Calendar, MapPin, X } from 'lucide-react';

interface FlyerModalProps {
  open: boolean;
  onClose: () => void;
}

export const FlyerModal: React.FC<FlyerModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Potluck Invitation Flyer"
      onClick={onClose}
    >
      <div
        className="zine-card relative max-h-[92vh] w-full max-w-md overflow-hidden bg-[#FAF7F0] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-[#1A1715] bg-[#FFD43B] px-4 py-3">
          <span className="font-display font-bold text-lg">The Official Flyer</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close flyer"
            className="zine-btn bg-white rounded-full p-1.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-3">
          <img
            src="/invitation.jpeg"
            alt="Potluck invitation: Svetozara Markovića 84, Sunday December 20th at 7 p.m., Hosted By Isaac & Alex"
            className="w-full rounded-xl border-2 border-[#1A1715]"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-medium text-neutral-800">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#FF5A2C]" />
              Svetozara Markovića 84
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#8A3FFC]" />
              Sun, Dec 20 · 7 p.m.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
