import React, { useState } from 'react';
import { Sparkles, Volume2 } from 'lucide-react';
import { Button, Card } from '../../components/core';

export interface AiSmartSummaryBoxProps {
  aiSummaryText: string;
  onNotify: (msg: string) => void;
}

export function AiSmartSummaryBox({
  aiSummaryText,
  onNotify,
}: AiSmartSummaryBoxProps) {
  const [speaking, setSpeaking] = useState(false);

  const handleSpeakSummary = () => {
    if (!('speechSynthesis' in window)) {
      onNotify('Tarayıcınız sesli okuma özelliğini desteklemiyor.');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(aiSummaryText);
    utter.lang = 'tr-TR';
    utter.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  return (
    <Card variant="ai-summary" padding="md">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '8px',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            fontWeight: 800,
            fontSize: '14.5px',
          }}
        >
          <Sparkles size={16} color="var(--color-ai-accent)" />
          <span>
            GİB{' '}
            <span style={{ color: 'var(--color-ai-accent)' }}>
              AI Akıllı Özet
            </span>
          </span>
        </div>

        <Button
          variant="ghost"
          size="xs"
          pill
          leftIcon={<Volume2 size={14} />}
          onClick={handleSpeakSummary}
        >
          {speaking ? 'Okumayı Durdur' : 'Sesli Oku'}
        </Button>
      </div>
      <p
        style={{
          margin: 0,
          fontSize: '13.5px',
          lineHeight: 1.6,
          color: 'var(--color-text-body)',
        }}
      >
        {aiSummaryText}
      </p>
    </Card>
  );
}
