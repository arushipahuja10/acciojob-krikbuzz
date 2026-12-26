import { callGemini } from './gemini.client.js';

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
}

// Fast deterministic filter for severe abuse, slurs, threats, and spam
const ABUSIVE_PATTERNS: RegExp[] = [
  /\b(fuck|fucking|fucker|shithead|bitch|asshole|bastard|cunt|dickhead|motherfucker)\b/i,
  /\b(kill yourself|kys|i will kill you|die bitch|shoot you)\b/i,
  /\b(chutiya|madarchod|behenchod|bhosdike|harami|randi)\b/i,
  /\b(nigger|faggot|retard)\b/i,
];

export function fastAbuseCheck(text: string): ModerationResult {
  const normalized = text.trim();
  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        allowed: false,
        reason: 'Message blocked: abusive or offensive language is not permitted.',
      };
    }
  }
  return { allowed: true };
}

export async function moderateChatMessage(text: string): Promise<ModerationResult> {
  const fast = fastAbuseCheck(text);
  if (!fast.allowed) return fast;

  const raw = await callGemini({
    systemInstruction:
      'You are a strict live cricket fan-chat moderator. Allow enthusiastic sports banter, cheering, and friendly rivalry. Block hate speech, slurs, personal harassment, sexual harassment, severe profanity, or threats of violence. Reply strictly in JSON: {"allowed": boolean, "reason": string}.',
    prompt: `Moderate this fan chat message:\n"""${text}"""`,
    temperature: 0,
    maxOutputTokens: 90,
    timeoutMs: 2500,
    jsonMode: true,
  });

  if (!raw) return { allowed: true };

  try {
    const parsed = JSON.parse(raw) as { allowed?: boolean; reason?: string };
    if (parsed.allowed === false) {
      return {
        allowed: false,
        reason:
          parsed.reason ||
          'Message blocked by AI moderation for violating community guidelines.',
      };
    }
  } catch {
    // If Gemini returned non-JSON, do not block benign chat
  }

  return { allowed: true };
}
