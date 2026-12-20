import { create } from 'zustand';

import { useApp } from '@/store';
import { haptic } from '@/theme';
import { toast } from '@/ui';

/**
 * DEMO: the life of the guardian consent message (BRD FR-GUARD-02): Sent → Opened → Approved.
 * Sending only marks the message as sent; the guardian screen has a quiet demo control that plays the rest
 * (opened after ~1.6 s, approved after ~4 s). It runs at module level, so the approval lands even if the
 * player has moved on (a toast and a haptic announce it wherever he is).
 */
export type GuardianStage = 'sent' | 'opened' | 'approved';

interface SimState {
  stage: GuardianStage | null;
  sentAt?: number;
  openedAt?: number;
  approvedAt?: number;
  running: boolean;
}

export const useGuardianSim = create<SimState>(() => ({ stage: null, running: false }));

let timers: ReturnType<typeof setTimeout>[] = [];
const clear = () => {
  timers.forEach(clearTimeout);
  timers = [];
};

export const OPEN_AFTER_MS = 1600;
export const APPROVE_AFTER_MS = 4000;

/** The consent message has gone out (or was sent again). Nothing else happens until the guardian acts. */
export function markGuardianSent() {
  clear();
  useGuardianSim.setState({ stage: 'sent', sentAt: Date.now(), openedAt: undefined, approvedAt: undefined, running: false });
  useApp.getState().setGuardian({ status: 'pending', approvedAt: undefined });
}

/** Plays the guardian's side: he opens the message, then approves. */
export function startGuardianSim(opts: { announce?: boolean } = {}) {
  clear();
  const sim = useGuardianSim.getState();
  useGuardianSim.setState({ stage: 'sent', sentAt: sim.sentAt ?? Date.now(), openedAt: undefined, approvedAt: undefined, running: true });
  useApp.getState().setGuardian({ status: 'pending', approvedAt: undefined });

  timers.push(
    setTimeout(() => {
      useGuardianSim.setState({ stage: 'opened', openedAt: Date.now() });
      haptic.light();
    }, OPEN_AFTER_MS),
  );
  timers.push(
    setTimeout(() => {
      const at = new Date().toISOString();
      useGuardianSim.setState({ stage: 'approved', approvedAt: Date.now(), running: false });
      useApp.getState().setGuardian({ status: 'approved', approvedAt: at });
      if (opts.announce) {
        const ar = useApp.getState().lang === 'ar';
        toast({ message: ar ? 'ولي أمرك وافق' : 'Your guardian approved', tone: 'lime', icon: 'checkmark.shield.fill' });
      } else {
        haptic.success();
      }
    }, APPROVE_AFTER_MS),
  );
}

/** Bring the simulation in line with the stored guardian after a reload. */
export function ensureGuardianSim() {
  const { guardian } = useApp.getState();
  const sim = useGuardianSim.getState();
  if (guardian.status === 'pending' && !sim.stage) useGuardianSim.setState({ stage: 'sent', sentAt: Date.now(), running: false });
  if (guardian.status === 'approved' && sim.stage !== 'approved') {
    const at = guardian.approvedAt ? new Date(guardian.approvedAt).getTime() : Date.now();
    useGuardianSim.setState({ stage: 'approved', running: false, sentAt: sim.sentAt ?? at, openedAt: sim.openedAt ?? at, approvedAt: at });
  }
}

export function stopGuardianSim() {
  clear();
  useGuardianSim.setState({ running: false });
}
