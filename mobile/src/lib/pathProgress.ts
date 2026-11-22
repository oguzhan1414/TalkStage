import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';

import { flatSteps, pathLevel, type FlatStep, type PathLevel, type PathStep } from '../data/path';
import { onPathSynced, schedulePathPush } from './pathSync';
import { trackEvent } from './analytics';
import { logLearningEvent } from './learningEvents';

/**
 * Progress on the learning path: stars per finished step, the parts finished of a reading lesson that is still
 * open, and the scene steps the learner chose to skip. Screens read the device copy; lib/pathSync.ts keeps the
 * server copy (backend /path-progress) in step with it, so a new phone or a reinstall brings it back.
 */
// v2: the A1 content was rewritten to the three-star format (docs/a1_ders_plani.md), so old progress is dropped.
const KEY = 'spekvia.path.v2';

export type PathProgress = {
  /** 1–3 for a finished reading/vocab step; scenes count as done with 3. */
  stars: Record<string, number>;
  /** Scene steps skipped for later: they never block the road. */
  skipped: Record<string, true>;
  /**
   * Reading lessons are three parts (words, grammar, story), one star each: the parts finished so far. Two parts
   * open the next step; the step counts as done (3 stars) after the third.
   */
  parts: Record<string, number>;
};

const EMPTY: PathProgress = { stars: {}, skipped: {}, parts: {} };

async function readPathProgress(): Promise<PathProgress> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? { ...EMPTY, ...(JSON.parse(raw) as PathProgress) } : EMPTY;
}

export async function loadPathProgress(): Promise<PathProgress> {
  try {
    return await readPathProgress();
  } catch {
    return EMPTY;
  }
}

async function persist(p: PathProgress) {
  await AsyncStorage.setItem(KEY, JSON.stringify(p));
  schedulePathPush();
}

async function save(p: PathProgress) {
  try {
    await persist(p);
  } catch {
    // best effort
  }
}

/** Keeps the best result of a step. */
export async function recordStep(stepId: string, stars: number): Promise<void> {
  trackEvent('path_step_completed', { step_id: stepId, level: stepId.split('-')[0], stars });
  logLearningEvent('step', stepId);
  const p = await loadPathProgress();
  p.stars = { ...p.stars, [stepId]: Math.max(stars, p.stars[stepId] ?? 0) };
  const { [stepId]: _, ...rest } = p.skipped;
  p.skipped = rest;
  await save(p);
}

/** One part of a reading lesson finished (1–3, in order); the third one finishes the step. */
export async function recordPart(stepId: string, part: number): Promise<{ before: number; after: number; unlocked?: PathStep }> {
  const levelId = stepId.split('-')[0];
  const p = await readPathProgress();
  const before = starsOf(p, stepId);
  const level = pathLevel(levelId);
  const advancing = part === 2 && before < 2 && currentStep(level, p).step.id === stepId;
  p.parts = { ...p.parts, [stepId]: Math.max(part, p.parts[stepId] ?? 0) };
  if (part >= 3) p.stars = { ...p.stars, [stepId]: 3 };
  // The interlude tells the learner that progress was saved. Let the caller retry if the local write fails.
  await persist(p);
  trackEvent(part >= 3 ? 'lesson_completed' : 'lesson_part_completed', { step_id: stepId, level: levelId, part });
  if (part >= 3) logLearningEvent('episode', stepId);
  const next = advancing ? currentStep(level, p).step : undefined;
  const unlocked = next && next.id !== stepId && next.kind !== 'soon' ? next : undefined;
  return { before, after: starsOf(p, stepId), unlocked };
}

/** Stars to show on a step: its result, or the parts of an unfinished reading lesson. */
export function starsOf(p: PathProgress, stepId: string) {
  return Math.max(p.stars[stepId] ?? 0, p.parts[stepId] ?? 0);
}

export async function skipStep(stepId: string): Promise<void> {
  trackEvent('path_step_skipped', { step_id: stepId });
  const p = await loadPathProgress();
  p.skipped = { ...p.skipped, [stepId]: true };
  await save(p);
}

export function isDone(p: PathProgress, stepId: string) {
  return (p.stars[stepId] ?? 0) > 0;
}

/** Done, two parts of a reading lesson, or skipped: the road moves past it. */
export function isPassed(p: PathProgress, stepId: string) {
  // Two stars of a reading lesson (words + grammar) open the next step; the story can be read later.
  return isDone(p, stepId) || (p.parts[stepId] ?? 0) >= 2 || !!p.skipped[stepId];
}

/** The first step the learner has not passed yet (the "next" card), or the last written one when all are done. */
export function currentStep(level: PathLevel, p: PathProgress): FlatStep {
  const steps = flatSteps(level);
  const next = steps.find((f) => !isPassed(p, f.step.id));
  return next ?? steps[steps.length - 1];
}

/** Reloads every time the screen comes back into focus (after finishing a lesson). */
export function usePathProgress() {
  const [progress, setProgress] = useState<PathProgress | null>(null);
  const reload = useCallback(() => {
    loadPathProgress().then(setProgress);
  }, []);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadPathProgress().then((p) => alive && setProgress(p));
      return () => {
        alive = false;
      };
    }, [])
  );
  // The server copy arrived after the screen loaded (first start on a new phone): show it.
  useEffect(() => onPathSynced(reload), [reload]);
  return { progress, reload };
}
