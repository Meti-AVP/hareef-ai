import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEMO_APPLICATIONS, DEMO_FOOT, DEMO_NOTIFICATIONS, DEMO_POSTS, DEMO_PROFILE, DEMO_SKILLS } from '@/data/content';
import type {
  AppNotification, Application, ChatMessage, Division, Foot, FootStats, Guardian, Lang, Post, PositionId, SkillRating,
} from '@/types';

export interface Profile {
  name: string;
  nameEn?: string;
  username: string;
  phone?: string;
  birthYear?: number;
  governorateId?: string;
  city?: string;
  positions: PositionId[];
  foot?: Foot;
  division?: Division;
  heightCm?: number;
  weightKg?: number;
  currentClub?: string;
  photoUri?: string;
  hue: number;
}

const EMPTY_PROFILE: Profile = { name: '', username: '', positions: [], hue: 95 };

export const FREE_APPLICATIONS_PER_MONTH = 3;

interface AppState {
  lang: Lang;
  /** 'none' = not signed in, 'demo' = exploring as Youssef, 'user' = real onboarding */
  session: 'none' | 'demo' | 'user';
  introSeen: boolean;
  setupDone: boolean;
  profile: Profile;
  guardian: Guardian;
  skills: SkillRating[];
  footStats?: FootStats;
  posts: Post[];
  applications: Application[];
  appliedThisMonth: number;
  isPlus: boolean;
  plan?: 'monthly' | 'yearly';
  notifications: AppNotification[];
  chat: ChatMessage[];
  followedClubs: string[];
  savedOpportunities: string[];

  // actions
  setLang: (l: Lang) => void;
  setIntroSeen: () => void;
  startDemo: () => void;
  signIn: (phone: string) => void;
  updateProfile: (p: Partial<Profile>) => void;
  completeSetup: () => void;
  setGuardian: (g: Partial<Guardian>) => void;
  addPost: (p: Post) => void;
  updatePost: (id: string, patch: Partial<Post>) => void;
  removePost: (id: string) => void;
  setSkills: (skills: SkillRating[], foot?: FootStats) => void;
  addApplication: (a: Application) => void;
  updateApplication: (id: string, patch: Partial<Application>) => void;
  removeApplication: (id: string) => void;
  subscribe: (plan: 'monthly' | 'yearly') => void;
  cancelPlus: () => void;
  pushNotification: (n: Omit<AppNotification, 'id' | 'at' | 'read'>) => void;
  markNotificationRead: (id: string) => void;
  markAllRead: () => void;
  addChat: (m: ChatMessage) => void;
  updateChat: (id: string, patch: Partial<ChatMessage>) => void;
  clearChat: () => void;
  toggleFollowClub: (id: string) => void;
  toggleSaveOpportunity: (id: string) => void;
  signOut: () => void;
}

const uid = () => Math.random().toString(36).slice(2, 10);

const INITIAL = {
  lang: 'ar' as Lang,
  session: 'none' as const,
  introSeen: false,
  setupDone: false,
  profile: EMPTY_PROFILE,
  guardian: { name: '', relation: 'father', phone: '', status: 'none' } as Guardian,
  skills: [] as SkillRating[],
  footStats: undefined as FootStats | undefined,
  posts: [] as Post[],
  applications: [] as Application[],
  appliedThisMonth: 0,
  isPlus: false,
  plan: undefined as 'monthly' | 'yearly' | undefined,
  notifications: [] as AppNotification[],
  chat: [] as ChatMessage[],
  followedClubs: [] as string[],
  savedOpportunities: [] as string[],
};

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      ...INITIAL,

      setLang: (lang) => set({ lang }),
      setIntroSeen: () => set({ introSeen: true }),

      startDemo: () =>
        set((s) => ({
          session: 'demo',
          introSeen: true,
          setupDone: true,
          profile: { ...DEMO_PROFILE, positions: [...DEMO_PROFILE.positions] },
          guardian: { name: 'عادل محمود', relation: 'father', phone: '+20 101 555 0199', status: 'approved', approvedAt: '2026-11-18T15:00:00Z' },
          skills: DEMO_SKILLS,
          footStats: DEMO_FOOT,
          posts: DEMO_POSTS,
          applications: DEMO_APPLICATIONS,
          appliedThisMonth: 2,
          isPlus: false,
          plan: undefined,
          notifications: DEMO_NOTIFICATIONS,
          chat: [],
          followedClubs: ['ismaily'],
          savedOpportunities: [],
          lang: s.lang,
        })),

      signIn: (phone) => set((s) => ({ session: 'user', introSeen: true, profile: { ...s.profile, phone } })),
      updateProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      completeSetup: () => set({ setupDone: true }),
      setGuardian: (g) => set((s) => ({ guardian: { ...s.guardian, ...g } })),

      addPost: (p) => set((s) => ({ posts: [p, ...s.posts] })),
      updatePost: (id, patch) => set((s) => ({ posts: s.posts.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      removePost: (id) => set((s) => ({ posts: s.posts.filter((p) => p.id !== id) })),
      setSkills: (skills, foot) => set((s) => ({ skills, footStats: foot ?? s.footStats })),

      addApplication: (a) => set((s) => ({ applications: [a, ...s.applications], appliedThisMonth: s.appliedThisMonth + 1 })),
      updateApplication: (id, patch) =>
        set((s) => ({ applications: s.applications.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
      removeApplication: (id) =>
        set((s) => ({
          applications: s.applications.filter((a) => a.id !== id),
          appliedThisMonth: Math.max(0, s.appliedThisMonth - 1),
        })),

      subscribe: (plan) => set({ isPlus: true, plan }),
      cancelPlus: () => set({ isPlus: false, plan: undefined }),

      pushNotification: (n) =>
        set((s) => ({ notifications: [{ ...n, id: uid(), at: new Date().toISOString(), read: false }, ...s.notifications] })),
      markNotificationRead: (id) =>
        set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
      markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),

      addChat: (m) => set((s) => ({ chat: [...s.chat, m] })),
      updateChat: (id, patch) => set((s) => ({ chat: s.chat.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
      clearChat: () => set({ chat: [] }),

      toggleFollowClub: (id) =>
        set((s) => ({
          followedClubs: s.followedClubs.includes(id) ? s.followedClubs.filter((x) => x !== id) : [...s.followedClubs, id],
        })),
      toggleSaveOpportunity: (id) =>
        set((s) => ({
          savedOpportunities: s.savedOpportunities.includes(id)
            ? s.savedOpportunities.filter((x) => x !== id)
            : [...s.savedOpportunities, id],
        })),

      signOut: () => set((s) => ({ ...INITIAL, lang: s.lang, introSeen: true })),
    }),
    {
      name: 'hareef-app-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);

export const newId = uid;
