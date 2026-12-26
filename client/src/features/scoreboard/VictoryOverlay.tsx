import { useEffect, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { ConfettiBurst } from '../../components/ui/ConfettiBurst';
import { TeamFlag } from '../../components/ui/TeamFlag';
import { playVictoryFanfare } from '../../lib/celebrationAudio';

export interface MatchVictoryResult {
  matchId: string;
  title: string;
  winnerShort: string;
  winnerName: string;
  marginText: string;
  teamAShort: string;
  teamAScore: string;
  teamBShort: string;
  teamBScore: string;
  key: number;
}

interface VictoryOverlayProps {
  victory: MatchVictoryResult | null;
  onClose: () => void;
}

export function VictoryOverlay({ victory, onClose }: VictoryOverlayProps) {
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [burstKey, setBurstKey] = useState(1);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (!victory) return;
    setSecondsLeft(15);
    setBurstKey(victory.key);

    let stopAudio = () => {};
    if (!muted) {
      stopAudio = playVictoryFanfare();
    }

    const countdown = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(countdown);
          onClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const confettiLoop = window.setInterval(() => {
      setBurstKey((k) => k + 1);
    }, 3500);

    return () => {
      window.clearInterval(countdown);
      window.clearInterval(confettiLoop);
      stopAudio();
    };
  }, [victory, onClose, muted]);

  if (!victory) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${victory.winnerName} wins`}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-maastricht/92 backdrop-blur-md text-white p-6 overflow-hidden"
    >
      <ConfettiBurst triggerKey={burstKey} intensity="victory" />

      {/* Top right controls: sound toggle + Cross (X) close button */}
      <div className="absolute top-5 right-5 z-30 flex items-center gap-2.5">
        <span className="font-mono text-xs text-white/75 tabular-nums">
          {secondsLeft}s
        </span>
        <button
          type="button"
          onClick={() => {
            if (muted) {
              setMuted(false);
              playVictoryFanfare();
            } else {
              setMuted(true);
            }
          }}
          aria-label={muted ? 'Unmute celebration music' : 'Mute celebration music'}
          className="rounded-full bg-white/15 hover:bg-white/25 p-2 text-white transition-colors"
        >
          {muted ? (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 text-meat-brown" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close celebration"
          className="rounded-full bg-white/15 hover:bg-paradise p-2 text-white transition-colors"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Waving Winner Flag + Crisp Scores Directly Below */}
      <div className="relative z-30 flex flex-col items-center text-center max-w-lg w-full">
        <span className="mb-4 rounded-full bg-meat-brown px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest text-maastricht">
          Match Result
        </span>

        <div className="my-2">
          <TeamFlag teamShort={victory.winnerShort} size="xl" wave />
        </div>

        <h2 className="mt-6 text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
          {victory.winnerName} Wins!
        </h2>
        <p className="mt-1 text-sm sm:text-base font-semibold text-meat-brown">
          {victory.marginText}
        </p>

        {/* Crisp Main Scores Just Below */}
        <div className="mt-6 w-full grid grid-cols-2 gap-3 rounded-lg bg-white/10 border border-white/15 p-4">
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-2">
              <TeamFlag teamShort={victory.teamAShort} size="sm" />
              <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                {victory.teamAShort}
              </span>
            </div>
            <span className="font-mono text-lg sm:text-xl font-extrabold tabular-nums text-white">
              {victory.teamAScore}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1.5 border-l border-white/15">
            <div className="flex items-center gap-2">
              <TeamFlag teamShort={victory.teamBShort} size="sm" />
              <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                {victory.teamBShort}
              </span>
            </div>
            <span className="font-mono text-lg sm:text-xl font-extrabold tabular-nums text-white">
              {victory.teamBScore}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
