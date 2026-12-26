import type { Ball, InningsScoreboard } from '@krikbuzz/shared';

const ALERT_STORAGE_KEY = 'krikbuzz_wicket_alerts';

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getSavedWicketAlertsEnabled(): boolean {
  try {
    return (
      localStorage.getItem(ALERT_STORAGE_KEY) === 'true' &&
      isNotificationSupported() &&
      Notification.permission === 'granted'
    );
  } catch {
    return false;
  }
}

export async function toggleWicketAlerts(currentlyEnabled: boolean): Promise<{
  enabled: boolean;
  error?: string;
}> {
  if (!isNotificationSupported()) {
    return {
      enabled: false,
      error: 'Browser notifications are not supported in this browser.',
    };
  }

  if (currentlyEnabled) {
    localStorage.setItem(ALERT_STORAGE_KEY, 'false');
    return { enabled: false };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    localStorage.setItem(ALERT_STORAGE_KEY, 'false');
    return {
      enabled: false,
      error: 'Notification permission was denied in browser settings.',
    };
  }

  localStorage.setItem(ALERT_STORAGE_KEY, 'true');
  await displayNotification('Wicket Alerts Enabled', {
    body: 'You will receive instant push alerts whenever a wicket falls.',
    tag: 'krikbuzz-alerts-enabled',
  });
  return { enabled: true };
}

export async function displayNotification(
  title: string,
  options: NotificationOptions
): Promise<void> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          icon: '/logo.png',
          badge: '/logo.png',
          ...options,
        });
        return;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new Notification(title, { icon: '/logo.png', ...options });
  } catch {
    // Ignore if blocked
  }
}

export async function notifyWicket(
  ball: Ball,
  scoreboard: InningsScoreboard
): Promise<void> {
  if (!ball.isWicket) return;
  if (!getSavedWicketAlertsEnabled()) return;

  await displayNotification(`WICKET! ${ball.batsman} is out!`, {
    body: `${ball.wicketType ?? 'Out'} b ${ball.bowler} • ${scoreboard.battingTeam} ${scoreboard.runs}/${scoreboard.wickets} (${scoreboard.overs} ov)`,
    tag: `wicket-${ball.matchId}-${ball.seq}`,
  });
}
