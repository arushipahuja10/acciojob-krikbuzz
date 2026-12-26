import type { Ball } from '@krikbuzz/shared';

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function pickNaturalVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferredNames = [
    'Google UK English Male',
    'Google UK English Female',
    'Google US English',
    'Rishi',
    'Daniel',
    'Samantha',
    'Karen',
    'Serena',
    'Natural',
    'Enhanced',
  ];

  for (const name of preferredNames) {
    const match = voices.find(
      (v) => v.lang.startsWith('en') && v.name.toLowerCase().includes(name.toLowerCase())
    );
    if (match) return match;
  }

  return (
    voices.find((v) => v.lang === 'en-IN') ??
    voices.find((v) => v.lang.startsWith('en')) ??
    null
  );
}

function buildNaturalFallbackLine(ball: Ball): string {
  const overPrefix =
    ball.ballInOver === 1 ? `Start of over ${ball.over}. ` : '';
  if (ball.isWicket) {
    return `${overPrefix}Big breakthrough! ${ball.bowler} gets ${ball.batsman}, out ${ball.wicketType ?? ''}!`;
  }
  if (ball.runsOffBat === 6) {
    return `${overPrefix}That is huge! ${ball.batsman} launches ${ball.bowler} all the way for six!`;
  }
  if (ball.runsOffBat === 4) {
    return `${overPrefix}Cracking shot! ${ball.batsman} finds the fence for four off ${ball.bowler}.`;
  }
  if (ball.extrasType === 'wide') {
    return `${overPrefix}Drifting down leg, wide called against ${ball.bowler}.`;
  }
  if (ball.extrasType === 'no_ball') {
    return `${overPrefix}Overstepped! No-ball by ${ball.bowler}, ${ball.totalBallRuns} runs added.`;
  }
  if (ball.totalBallRuns === 0) {
    return `${overPrefix}Good tight delivery from ${ball.bowler}, ${ball.batsman} defends for no run.`;
  }
  return `${overPrefix}${ball.batsman} tucks ${ball.bowler} away for ${ball.totalBallRuns} run${ball.totalBallRuns > 1 ? 's' : ''}.`;
}

export function stopLiveCommentaryAudio(): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}

export function speakBallCommentary(ball: Ball, commentaryText?: string | null): void {
  if (!isSpeechSynthesisSupported()) return;

  const text = (commentaryText ?? ball.commentary)?.trim() || buildNaturalFallbackLine(ball);
  const isHighDrama = ball.isWicket || ball.runsOffBat === 6 || ball.runsOffBat === 4;

  // Never build up a stale audio queue; interrupt only for exciting moments
  if (window.speechSynthesis.speaking) {
    if (!isHighDrama) return;
    window.speechSynthesis.cancel();
  }

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickNaturalVoice();
  if (voice) utterance.voice = voice;

  if (ball.isWicket) {
    utterance.rate = 1.06;
    utterance.pitch = 1.14;
  } else if (ball.runsOffBat === 6) {
    utterance.rate = 1.08;
    utterance.pitch = 1.12;
  } else if (ball.runsOffBat === 4) {
    utterance.rate = 1.04;
    utterance.pitch = 1.06;
  } else {
    utterance.rate = 0.98;
    utterance.pitch = 1.0;
  }

  utterance.volume = 1;
  window.speechSynthesis.speak(utterance);
}
