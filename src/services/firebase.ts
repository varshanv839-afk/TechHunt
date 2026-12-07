import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { ChatTurn, LifestyleEntry, UserProfile } from '../types/bodyverse';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      email: string | null;
    }[];
  };
}

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
const googleProvider = new GoogleAuthProvider();
const ensuredProfiles = new Set<string>();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const msg = error instanceof Error ? error.message : String(error);
  const info: FirestoreErrorInfo = {
    error: msg,
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) ?? [],
    },
  };
  console.error('[BODYVERSE Firestore]', JSON.stringify(info));
  throw new Error(JSON.stringify(info));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(result.user);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  ensuredProfiles.clear();
  await signOut(auth);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const existing = await getDoc(userRef);
    if (existing.exists()) {
      ensuredProfiles.add(user.uid);
      const data = existing.data();
      return {
        uid: user.uid,
        displayName: String(data.displayName ?? user.displayName ?? 'BODYVERSE Explorer'),
        email: String(data.email ?? user.email ?? ''),
        primaryGoal: String(data.primaryGoal ?? 'Understand how daily habits shape my physiological systems'),
        sleepTargetHours: Number(data.sleepTargetHours ?? 8),
        waterTargetLiters: Number(data.waterTargetLiters ?? 2.2),
      };
    }

    const profile: UserProfile = {
      uid: user.uid,
      displayName: (user.displayName || 'BODYVERSE Explorer').slice(0, 100),
      email: (user.email || 'user@bodyverse.app').slice(0, 200),
      primaryGoal: 'Connect everyday lifestyle choices with internal physiological balance',
      sleepTargetHours: 8,
      waterTargetLiters: 2.2,
    };

    await setDoc(userRef, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    ensuredProfiles.add(user.uid);
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export async function fetchUserEntries(userId: string): Promise<LifestyleEntry[]> {
  const path = `users/${userId}/lifestyleLogs`;
  try {
    const q = query(
      collection(db, 'users', userId, 'lifestyleLogs'),
      where('userId', '==', userId),
      limit(45)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId ?? userId),
          date: String(data.date ?? d.id),
          mealsConsumed: String(data.mealsConsumed ?? ''),
          foodCategories: Array.isArray(data.foodCategories) ? data.foodCategories.map(String) : [],
          nutritionQuality: Number(data.nutritionQuality ?? 7),
          eatingPattern: data.eatingPattern ?? 'regular_balanced',
          activityType: String(data.activityType ?? 'Walking'),
          activityDurationMin: Number(data.activityDurationMin ?? 30),
          activityIntensity: data.activityIntensity ?? 'moderate',
          physicalExertion: Number(data.physicalExertion ?? 5),
          sleepHours: Number(data.sleepHours ?? 7),
          sleepQuality: Number(data.sleepQuality ?? 7),
          recoveryFeeling: data.recoveryFeeling ?? 'moderate',
          stressLevel: Number(data.stressLevel ?? 5),
          mood: String(data.mood ?? 'Steady'),
          dailyPressure: data.dailyPressure ?? 'moderate',
          mentalFocus: Number(data.mentalFocus ?? 7),
          screenTimeHours: Number(data.screenTimeHours ?? 6),
          concentrationBlocks: Number(data.concentrationBlocks ?? 4),
          waterLiters: Number(data.waterLiters ?? 2),
          notes: String(data.notes ?? ''),
          dataSource: data.dataSource === 'sample_demo' ? 'sample_demo' : 'user_entered',
        } as LifestyleEntry;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertLifestyleEntry(userId: string, entry: LifestyleEntry): Promise<void> {
  const logId = entry.date;
  const path = `users/${userId}/lifestyleLogs/${logId}`;
  const ref = doc(db, 'users', userId, 'lifestyleLogs', logId);

  try {
    if (auth.currentUser && auth.currentUser.uid === userId && !ensuredProfiles.has(userId)) {
      await ensureUserProfile(auth.currentUser);
    }

    const existing = await getDoc(ref);

    const mutableFields = {
      mealsConsumed: entry.mealsConsumed.slice(0, 400),
      foodCategories: entry.foodCategories.slice(0, 10).map((s) => String(s).slice(0, 60)),
      nutritionQuality: clamp(Math.round(entry.nutritionQuality), 1, 10),
      eatingPattern: entry.eatingPattern,
      activityType: (entry.activityType.trim() || 'Daily Movement').slice(0, 80),
      activityDurationMin: clamp(Math.round(entry.activityDurationMin), 0, 600),
      activityIntensity: entry.activityIntensity,
      physicalExertion: clamp(Math.round(entry.physicalExertion), 1, 10),
      sleepHours: Number(clamp(entry.sleepHours, 0, 24).toFixed(1)),
      sleepQuality: clamp(Math.round(entry.sleepQuality), 1, 10),
      recoveryFeeling: entry.recoveryFeeling,
      stressLevel: clamp(Math.round(entry.stressLevel), 1, 10),
      mood: (entry.mood.trim() || 'Steady').slice(0, 60),
      dailyPressure: entry.dailyPressure,
      mentalFocus: clamp(Math.round(entry.mentalFocus), 1, 10),
      screenTimeHours: Number(clamp(entry.screenTimeHours, 0, 24).toFixed(1)),
      concentrationBlocks: clamp(Math.round(entry.concentrationBlocks), 0, 20),
      waterLiters: Number(clamp(entry.waterLiters, 0, 12).toFixed(2)),
      notes: entry.notes.slice(0, 600),
      dataSource: 'user_entered' as const,
    };

    if (existing.exists()) {
      const existingData = existing.data();
      const allowedKeys = new Set([
        'userId', 'date', 'mealsConsumed', 'foodCategories', 'nutritionQuality', 'eatingPattern',
        'activityType', 'activityDurationMin', 'activityIntensity', 'physicalExertion',
        'sleepHours', 'sleepQuality', 'recoveryFeeling', 'stressLevel', 'mood', 'dailyPressure',
        'mentalFocus', 'screenTimeHours', 'concentrationBlocks', 'waterLiters', 'notes', 'dataSource',
        'createdAt', 'updatedAt',
      ]);
      const existingKeys = Object.keys(existingData);
      const isCurrentSchema =
        existingKeys.length === allowedKeys.size &&
        existingKeys.every((k) => allowedKeys.has(k)) &&
        existingData.userId === userId &&
        existingData.date === entry.date &&
        existingData.createdAt !== undefined;

      if (isCurrentSchema) {
        await updateDoc(ref, {
          ...mutableFields,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      // Legacy or mismatched schema document: remove old fields cleanly before recreating
      await deleteDoc(ref);
    }

    await setDoc(ref, {
      userId,
      date: entry.date,
      ...mutableFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchChatHistory(userId: string): Promise<ChatTurn[]> {
  const path = `users/${userId}/chatMessages`;
  try {
    const q = query(
      collection(db, 'users', userId, 'chatMessages'),
      where('userId', '==', userId),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          role: (data.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
          content: String(data.content ?? ''),
          createdAtIso: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
        };
      })
      .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function persistChatTurn(userId: string, role: 'user' | 'assistant', content: string): Promise<void> {
  const path = `users/${userId}/chatMessages`;
  const trimmed = content.trim().slice(0, 4000);
  if (!trimmed) return;
  try {
    await addDoc(collection(db, 'users', userId, 'chatMessages'), {
      userId,
      role,
      content: trimmed,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function persistAiAnalysisSummary(
  userId: string,
  logDate: string,
  headline: string,
  summary: string,
  patterns: string[],
  causeEffectChains: string[],
  recommendations: string[]
): Promise<void> {
  const path = `users/${userId}/aiAnalyses`;
  try {
    await addDoc(collection(db, 'users', userId, 'aiAnalyses'), {
      userId,
      logDate,
      headline: (headline.trim() || 'BODYVERSE Analysis').slice(0, 200),
      summary: (summary.trim() || 'Lifestyle physiology analysis generated.').slice(0, 1500),
      patterns: patterns.slice(0, 10).map((s) => String(s).slice(0, 240)),
      causeEffectChains: causeEffectChains.slice(0, 10).map((s) => String(s).slice(0, 240)),
      recommendations: recommendations.slice(0, 10).map((s) => String(s).slice(0, 240)),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
