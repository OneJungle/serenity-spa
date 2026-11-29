import { useEffect, useState } from 'react';
import { fetchBookingChallenge } from '../lib/website-booking';

export function MathChallenge({
  nonce,
  answer,
  onAnswer,
  onChallenge,
  prompt,
  placeholder,
  unavailable,
}: {
  nonce: number;
  answer: string;
  onAnswer: (value: string) => void;
  onChallenge: (id: string) => void;
  prompt: string;
  placeholder: string;
  unavailable: string;
}) {
  const [image, setImage] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    onChallenge('');
    setImage('');
    setFailed(false);
    fetchBookingChallenge()
      .then((challenge) => {
        if (cancelled) return;
        setImage(challenge.image);
        onChallenge(challenge.id);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [nonce, onChallenge]);

  return (
    <div className="border border-bronze-500/20 bg-ember-950/50 p-4">
      <p className="mb-3 text-[11px] uppercase tracking-[0.2em] text-bronze-400">{prompt}</p>
      {image ? (
        <img
          src={image}
          alt=""
          draggable={false}
          className="pointer-events-none h-16 w-auto max-w-full select-none"
        />
      ) : (
        <p className="text-sm text-ash">{failed ? unavailable : '…'}</p>
      )}
      <label className="mt-4 block">
        <input
          aria-label={placeholder}
          inputMode="numeric"
          autoComplete="off"
          name="booking-check"
          value={answer}
          onChange={(event) => onAnswer(event.target.value.replace(/[^\d]/g, '').slice(0, 2))}
          placeholder={placeholder}
          className="w-28 border border-bronze-500/20 bg-ember-950/50 px-4 py-3 text-cream outline-none transition-colors placeholder:text-ash/50 focus:border-bronze-400"
        />
      </label>
    </div>
  );
}
