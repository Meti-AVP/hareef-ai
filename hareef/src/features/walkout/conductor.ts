import type { VideoPlayer } from 'expo-video';
import { useEffect, useRef } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { FILM, type FilmKey, type Plan } from './timeline';

export type Players = Record<FilmKey, VideoPlayer | null>;
export type Shown = Record<FilmKey, SharedValue<number>>;

/**
 * Runs the walkout's one clock. While a film plays, the clock IS the film's time (read every frame), so the faces on
 * the banners, the card that rides the camera and the side screens stay locked to the picture even when a film is
 * slow to start; between films it runs on the wall clock. Films hand over without a cut: the next one is shown only
 * once it presents frames, the one before stays under it until then (their boundary frames are the same picture).
 * Felt moments (haptics) fire off the clock, so they stay in time with what is on screen.
 * `freezeAt` (web preview) pins the clock and parks the right film on the matching frame.
 */
export function useConductor({ plan, players, t, shown, freezeAt, events }: {
  plan: Plan;
  players: Players;
  t: SharedValue<number>;
  shown: Shown;
  freezeAt?: number;
  events: { at: number; fn: () => void }[];
}) {
  const st = useRef({ cur: freezeAt ?? 0, idx: -1, began: 0, kick: 0, started: false, done: false, raf: 0 });

  const showOnly = (key: FilmKey | null) => {
    (Object.keys(shown) as FilmKey[]).forEach((k) => {
      shown[k].value = k === key ? 1 : 0;
    });
  };
  const pauseAllBut = (key: FilmKey | null) => {
    (Object.keys(players) as FilmKey[]).forEach((k) => {
      const p = players[k];
      if (p && k !== key) {
        try {
          p.pause();
        } catch {}
      }
    });
  };

  // the walk-in's last seconds loop for the final hold
  useEffect(() => {
    const p = players.walkin;
    if (!p) return;
    const sub = p.addListener('playToEnd', () => {
      try {
        p.currentTime = FILM.walkLoop[0] / 1000;
        p.play();
      } catch {}
    });
    return () => sub.remove();
  }, [players.walkin]);

  useEffect(() => {
    const s = st.current;
    if (freezeAt != null) {
      park(plan, players, freezeAt);
      const f = filmAt(plan, freezeAt);
      showOnly(f ? f.key : null);
      t.value = freezeAt;
      // the web player applies a seek only once its <video> is mounted: try again a little later
      const again = [400, 1200, 2500].map((ms) => setTimeout(() => park(plan, players, freezeAt), ms));
      return () => again.forEach(clearTimeout);
    }
    const evs = [...events].sort((a, b) => a.at - b.at);
    let ei = 0;
    let last = performance.now();
    const step = () => {
      const now = performance.now();
      const dt = Math.min(80, now - last);
      last = now;
      const idx = plan.films.findIndex((f) => s.cur >= f.start && s.cur < f.start + f.dur);
      if (idx !== s.idx) {
        s.idx = idx;
        s.started = false;
        s.began = now;
        const f = plan.films[idx];
        const p = f ? players[f.key] : null;
        if (p) {
          try {
            p.currentTime = Math.max(0, (s.cur - f.start) / 1000);
            p.play();
          } catch {}
        }
      }
      const f = plan.films[idx];
      const p = f ? players[f.key] : null;
      let next = s.cur + dt;
      if (f && p) {
        let ct = 0;
        try {
          ct = p.currentTime * 1000;
        } catch {}
        if (!s.started) {
          // a player whose view was not attached yet ignored the first play(): ask again
          if (ct <= 15 && now - s.kick > 250) {
            s.kick = now;
            try {
              if (!p.playing) p.play();
            } catch {}
          }
          // shown as soon as it presents frames; given up on (wall clock) if it has not started in 1.5 s
          if (ct > 15 || now - s.began > 1500) {
            s.started = true;
            showOnly(f.key);
            pauseAllBut(f.key);
          } else if (f.sync) next = s.cur;
        }
        if (s.started && f.sync && ct > 15) {
          const dur = (p.duration || 0) * 1000;
          const ended = dur > 0 && ct >= dur - 45;
          next = ended ? s.cur + dt : Math.max(s.cur, Math.min(f.start + ct, s.cur + 120));
        }
      } else if (f && !s.started) {
        s.started = true;
        showOnly(null);
      }
      s.cur = Math.min(plan.end, next);
      t.value = s.cur;
      while (ei < evs.length && evs[ei].at <= s.cur) {
        try {
          evs[ei].fn();
        } catch {}
        ei++;
      }
      if (s.cur >= plan.end) {
        s.done = true;
        return;
      }
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(s.raf);
      pauseAllBut(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** tap: run the clock out and put the films where the end of the show is */
  const skip = () => {
    const s = st.current;
    if (s.done || freezeAt != null) return false;
    cancelAnimationFrame(s.raf);
    s.cur = plan.end;
    s.done = true;
    t.value = plan.end;
    const last = plan.films[plan.films.length - 1];
    const p = players[last.key];
    if (p) {
      try {
        if (last.key === 'walkin') p.currentTime = FILM.walkLoop[0] / 1000;
        p.play();
      } catch {}
    }
    showOnly(p ? last.key : null);
    pauseAllBut(p ? last.key : null);
    return true;
  };
  return { skip };
}

export function filmAt(plan: Plan, at: number) {
  return plan.films.find((f) => at >= f.start && at < f.start + f.dur) ?? null;
}

/** the film under clock `at`, parked (paused) on its frame: the web preview's freeze */
function park(plan: Plan, players: Players, at: number) {
  const f = filmAt(plan, at);
  if (!f) return;
  const p = players[f.key];
  if (!p) return;
  let ms = at - f.start;
  if (f.key === 'loop') ms %= FILM.loop;
  if (f.key === 'walkin' && ms >= FILM.walkLoop[1]) ms = FILM.walkLoop[0] + ((ms - FILM.walkLoop[0]) % (FILM.walkLoop[1] - FILM.walkLoop[0]));
  try {
    p.pause();
    p.currentTime = ms / 1000;
  } catch {}
}
