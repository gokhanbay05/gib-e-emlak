import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CornerDownLeft, MapPin, Sparkles, X } from 'lucide-react';
import {
  fetchAiPropertyRecommendations,
  type AiCriterionChip,
  type AiRecommendationItem,
} from '../../api/properties';
import type { PropertyRecord } from '../../types';
import { formatPriceTL, getPropertyGallery } from '../../lib/utils';
import { Badge, Button, Card } from '../core';
import { useBodyScrollLock, useVisualViewport } from '../core/Modal';
import '../../css/modals/AiSearchModal.css';

export interface AiSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProperty: (property: PropertyRecord) => void;
}

const QUICK_AI_SUGGESTIONS = [
  "Kadıköy'de Söğütlüçeşme Marmaray istasyonuna yakın kiralık 2+1",
  "Çankaya'da Kızılay metro istasyonuna yakın kiralık veya satılık 3+1",
  "Karşıyaka veya Çeşme'de denize yakın satılık 3+1 veya villa",
  "Antalya Konyaaltı'nda havuzlu sitede satılık daire",
];

/**
 * Madde 7: Framer Motion ile sağ alttaki AI buton noktasından parıltılı dairesel büyüme
 * (clip-path: circle) animasyonuyla tüm ekrana açılan GİB AI Akıllı Arama deneyimi.
 */
export function AiSearchModal({
  isOpen,
  onClose,
  onSelectProperty,
}: AiSearchModalProps) {
  useBodyScrollLock(isOpen);
  const vvBox = useVisualViewport(isOpen);
  const [prompt, setPrompt] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AiRecommendationItem[]>([]);
  const [criteriaChips, setCriteriaChips] = useState<AiCriterionChip[]>([]);
  const [excludedKeys, setExcludedKeys] = useState<string[]>([]);
  const [isExactMatch, setIsExactMatch] = useState(true);
  const [guidanceMessage, setGuidanceMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const runAiQuery = async (text: string, nextExcluded: string[] = []) => {
    const cleaned = text.trim();
    if (cleaned.length < 10) {
      setValidationError(
        'Biraz daha detay verir misiniz? Arama metni en az 10 karakter olmalıdır (Örn: Çankaya 3+1 4 milyona kadar).',
      );
      return;
    }
    if (cleaned.length > 300) {
      setValidationError('Akıllı arama metni en fazla 300 karakter olabilir.');
      return;
    }
    setValidationError(null);
    setGuidanceMessage(null);
    setSubmittedQuery(cleaned);
    setExcludedKeys(nextExcluded);
    if (nextExcluded.length === 0) setPrompt('');
    setLoading(true);
    try {
      const res = await fetchAiPropertyRecommendations(cleaned, nextExcluded);
      setResults(res.recommendations);
      setCriteriaChips(res.extracted_criteria ?? []);
      setIsExactMatch(res.is_exact_match !== false);
      setGuidanceMessage(res.message ?? null);
    } catch (err) {
      setResults([]);
      setGuidanceMessage(null);
      setValidationError(
        err instanceof Error
          ? err.message
          : 'Yapay zekâ araması şu an yanıt veremiyor. Klasik filtreleri kullanabilirsiniz.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveChip = (chipKey: string) => {
    if (!submittedQuery) return;
    const nextExcluded = [...excludedKeys, chipKey];
    void runAiQuery(submittedQuery, nextExcluded);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="ai-radial-overlay"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: 'fixed',
            top: vvBox ? `${vvBox.top}px` : 0,
            left: 0,
            right: 0,
            height: vvBox ? `${vvBox.height}px` : '100dvh',
            zIndex: 1300,
            backgroundColor: 'var(--color-bg-surface)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            overscrollBehavior: 'contain',
          }}
        >
          {/* Parıltılı Enerji Halesi Efekt Katmanı */}
          <motion.div
            initial={{ scale: 0.2, opacity: 0.9 }}
            animate={{ scale: 2.2, opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            style={{
              position: 'fixed',
              right: '40px',
              bottom: '40px',
              width: '180px',
              height: '180px',
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(168,85,247,0.55) 0%, rgba(99,102,241,0.25) 50%, transparent 75%)',
              pointerEvents: 'none',
              zIndex: 0,
            }}
          />

          <div
            className="ai-search-canvas"
            style={{ position: 'relative', zIndex: 1 }}
          >
            <header className="ai-search-topbar">
              <div className="ai-search-brand">
                <Sparkles size={20} />
                <span>GİB AI Akıllı Arama</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                pill
                onClick={onClose}
                aria-label="Kapat"
              >
                <X size={20} />
              </Button>
            </header>

            <div className="ai-search-thread">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.14, duration: 0.28 }}
              >
                <div
                  style={{
                    color: 'var(--color-ai-accent)',
                    marginBottom: '8px',
                  }}
                >
                  <Sparkles size={22} />
                </div>
                <div className="ai-greeting-bubble">
                  Merhaba! Ben <strong>GİB AI</strong>. Aradığın evi kendi
                  cümlelerinle anlat, uygun ilanları senin için bulayım. Örneğin
                  şehir, semt, kiralık mı satılık mı, oda sayısı ve bütçeni
                  yazman yeterli.
                </div>
              </motion.div>

              <motion.div
                className="ai-suggestions-block"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.28 }}
              >
                <span className="ai-suggestions-title">
                  <Sparkles size={14} />
                  <span>Öneriler</span>
                </span>
                {QUICK_AI_SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="ai-suggestion-pill"
                    onClick={() => void runAiQuery(item)}
                  >
                    {item}
                  </button>
                ))}
              </motion.div>

              {submittedQuery && (
                <div className="ai-user-query-bubble">{submittedQuery}</div>
              )}

              {loading && (
                <div className="ai-greeting-bubble">
                  GİB AI portföydeki ilanları kriterlerinize göre analiz
                  ediyor...
                </div>
              )}

              {validationError && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--color-danger-bg)',
                    color: 'var(--color-danger-text)',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ flex: '1 1 200px' }}>{validationError}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    pill
                    onClick={onClose}
                  >
                    Filtreli Aramaya Geç
                  </Button>
                </div>
              )}

              {!loading && submittedQuery && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  {criteriaChips.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '12px',
                          color: 'var(--color-text-muted)',
                          fontWeight: 600,
                        }}
                      >
                        Anlaşılan Kriterler:
                      </span>
                      {criteriaChips.map((chip) => (
                        <button
                          key={chip.key}
                          type="button"
                          onClick={() => handleRemoveChip(chip.key)}
                          title="Bu kriteri kaldır ve sonuçları yenile"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '4px 10px',
                            borderRadius: '999px',
                            border: '1px solid rgba(124, 58, 237, 0.35)',
                            backgroundColor: 'rgba(124, 58, 237, 0.1)',
                            color: 'var(--color-ai-accent)',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <span>{chip.label}</span>
                          <X size={12} />
                        </button>
                      ))}
                    </div>
                  )}

                  {guidanceMessage && (
                    <div
                      role="status"
                      style={{
                        padding: '12px 14px',
                        borderRadius: '12px',
                        border: '1px solid rgba(245, 158, 11, 0.35)',
                        backgroundColor: 'rgba(245, 158, 11, 0.1)',
                        color: 'var(--color-text-body)',
                        fontSize: '13px',
                        lineHeight: 1.5,
                        fontWeight: 500,
                      }}
                    >
                      {guidanceMessage}
                    </div>
                  )}

                  {(results.length > 0 || !guidanceMessage) && (
                    <div style={{ fontSize: '13.5px', fontWeight: 700 }}>
                      {isExactMatch
                        ? `Talebinizle eşleşen ${results.length} gayrimenkul önerisi bulundu:`
                        : `Tam eşleşme bulunamadı — Kriterlerinize en yakın Benzer İlanlar (${results.length}):`}
                    </div>
                  )}
                  {results.map((item) => {
                    const p = item.property;
                    const img = getPropertyGallery(p)[0];
                    return (
                      <Card
                        key={p.id}
                        variant="interactive"
                        padding="sm"
                        onClick={() => {
                          onClose();
                          onSelectProperty(p);
                        }}
                      >
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '130px minmax(0, 1fr)',
                            gap: '14px',
                            alignItems: 'center',
                          }}
                        >
                          <img
                            src={img}
                            alt={p.title}
                            style={{
                              width: '130px',
                              height: '92px',
                              objectFit: 'cover',
                              borderRadius: '10px',
                            }}
                          />
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '4px',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '8px',
                              }}
                            >
                              <span
                                style={{
                                  fontSize: '16px',
                                  fontWeight: 800,
                                  color: 'var(--color-primary)',
                                }}
                              >
                                {formatPriceTL(p.price)}
                              </span>
                              <Badge variant="ai">%{item.score} Uyum</Badge>
                            </div>
                            <div style={{ fontWeight: 700, fontSize: '14px' }}>
                              {p.title}
                            </div>
                            <div
                              style={{
                                fontSize: '12px',
                                color: 'var(--color-text-muted)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '5px',
                              }}
                            >
                              <MapPin size={12} />
                              <span>
                                {p.district} / {p.city} • {p.room_count} •{' '}
                                {p.gross_sqm} m²
                              </span>
                            </div>
                            <div
                              style={{
                                fontSize: '12px',
                                color: 'var(--color-ai-accent)',
                              }}
                            >
                              {item.explanation}
                            </div>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>

            <footer className="ai-search-bottom-bar">
              <form
                className="ai-search-input-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void runAiQuery(prompt);
                }}
              >
                <input
                  type="text"
                  maxLength={300}
                  className="ai-search-text-input"
                  placeholder="Aradığınız evi kendi cümlelerinizle tarif edin (10–300 karakter)..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
                <span
                  style={{
                    fontSize: '11px',
                    color: 'var(--color-text-muted)',
                    fontWeight: 600,
                    flexShrink: 0,
                  }}
                >
                  {prompt.length}/300
                </span>
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon-sm"
                  pill
                  aria-label="Gönder"
                >
                  <CornerDownLeft size={16} />
                </Button>
              </form>
              <span className="ai-search-disclaimer">
                GİB AI akıllıdır ancak hata yapabilir, önemli ilan detaylarını
                kontrol ediniz.
              </span>
            </footer>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default AiSearchModal;
