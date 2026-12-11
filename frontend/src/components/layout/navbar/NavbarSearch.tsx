import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, Sparkles } from 'lucide-react';

export interface NavbarDesktopSearchProps {
  visible: boolean;
  draftSearch: string;
  onChangeDraft: (val: string) => void;
  onSubmit: (submittedText: string) => void;
}

export function NavbarDesktopSearch({
  visible,
  draftSearch,
  onChangeDraft,
  onSubmit,
}: NavbarDesktopSearchProps) {
  return (
    <div className="navbar-center-slot">
      <AnimatePresence initial={false}>
        {visible && (
          <motion.div
            key="navbar-search"
            initial={{ opacity: 0, maxWidth: 0, scale: 0.88, y: -4 }}
            animate={{ opacity: 1, maxWidth: 400, scale: 1, y: 0 }}
            exit={{ opacity: 0, maxWidth: 0, scale: 0.88, y: -4 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="navbar-search-wrap"
            style={{ overflow: 'hidden', originX: 0.5 }}
          >
            <form
              className="navbar-search-box"
              onSubmit={(e) => {
                e.preventDefault();
                onSubmit(draftSearch);
              }}
            >
              <span className="navbar-search-sparkle">
                <Sparkles size={15} />
              </span>
              <input
                type="text"
                className="navbar-search-input"
                placeholder="Kelime veya konum yazıp Ara'ya basın..."
                value={draftSearch}
                onChange={(e) => onChangeDraft(e.target.value)}
              />
              <button
                type="submit"
                className="navbar-search-btn"
                aria-label="Ara"
                title="Ara"
              >
                <Search size={16} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export interface NavbarMobileSearchProps {
  visible: boolean;
  draftSearch: string;
  onChangeDraft: (val: string) => void;
  onSubmit: (submittedText: string) => void;
  onClose: () => void;
}

export function NavbarMobileSearch({
  visible,
  draftSearch,
  onChangeDraft,
  onSubmit,
  onClose,
}: NavbarMobileSearchProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="mobile-search-dropbar"
          className="mobile-search-dropbar"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
        >
          <form
            className="navbar-search-box"
            onSubmit={(e) => {
              e.preventDefault();
              onClose();
              onSubmit(draftSearch);
            }}
          >
            <span className="navbar-search-sparkle">
              <Sparkles size={15} />
            </span>
            <input
              type="text"
              className="navbar-search-input"
              placeholder="Konum veya kelime yazıp Ara'ya basın..."
              value={draftSearch}
              onChange={(e) => onChangeDraft(e.target.value)}
              autoFocus
            />
            <button
              type="submit"
              className="mobile-search-submit-btn"
              aria-label="Ara"
            >
              Ara
            </button>
          </form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
