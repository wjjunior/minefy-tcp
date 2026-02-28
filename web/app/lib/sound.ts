/**
 * Notification sound utility
 * Generates a notification sound using Web Audio API
 * No external audio files needed
 */

export class NotificationSound {
  private audioContext: AudioContext | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  /**
   * Play notification sound
   * Uses a pleasant chime sound
   */
  play(): void {
    if (!this.audioContext) return;

    // Resume audio context if suspended (browser policy)
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }

    const now = this.audioContext.currentTime;

    // Create oscillator for main tone
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    // Configure sound: pleasant chime
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, now); // C5
    oscillator.frequency.exponentialRampToValueAtTime(1046.5, now + 0.1); // C6

    // Envelope
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.3, now + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

    oscillator.start(now);
    oscillator.stop(now + 0.5);

    // Second tone for harmony
    const oscillator2 = this.audioContext.createOscillator();
    const gainNode2 = this.audioContext.createGain();

    oscillator2.connect(gainNode2);
    gainNode2.connect(this.audioContext.destination);

    oscillator2.type = 'sine';
    oscillator2.frequency.setValueAtTime(659.25, now + 0.1); // E5
    oscillator2.frequency.exponentialRampToValueAtTime(1318.5, now + 0.2); // E6

    gainNode2.gain.setValueAtTime(0, now + 0.1);
    gainNode2.gain.linearRampToValueAtTime(0.2, now + 0.15);
    gainNode2.gain.exponentialRampToValueAtTime(0.01, now + 0.6);

    oscillator2.start(now + 0.1);
    oscillator2.stop(now + 0.6);
  }

  /**
   * Play a short beep sound
   */
  playBeep(): void {
    if (!this.audioContext) return;

    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }

    const now = this.audioContext.currentTime;
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, now); // A5

    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.2, now + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

    oscillator.start(now);
    oscillator.stop(now + 0.2);
  }
}

// Singleton instance
let notificationSound: NotificationSound | null = null;

export function getNotificationSound(): NotificationSound {
  if (!notificationSound) {
    notificationSound = new NotificationSound();
  }
  return notificationSound;
}

export function playNotificationSound(): void {
  getNotificationSound().play();
}

export function playBeep(): void {
  getNotificationSound().playBeep();
}
