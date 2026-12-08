export type GraphicsQuality = 'low' | 'medium' | 'high';

export type GameScreen = 'splash' | 'loading' | 'playing';

export type ActiveModal =
  | 'none'
  | 'dialogue'
  | 'knowledge'
  | 'inventory'
  | 'map'
  | 'pause'
  | 'victory'
  | 'quiz'
  | 'study_slide';

export interface MissionTask {
  id: number;
  title: string;
  description: string;
  xp: number;
  coins: number;
  unlocksSlideId: number;
  quizSlideId: number | null;
  completed: boolean;
}

export interface TopicSectionItem {
  heading: string;
  body?: string;
  bullets?: string[];
}

export interface StudyTopicNote {
  topicNumber: string;
  title: string;
  sections: TopicSectionItem[];
}

export interface McqQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface StudySlide {
  id: number;
  missionId: number;
  shortLabel: string;
  title: string;
  topicRange: string;
  imagePath: string;
  keyTakeaway: string;
  topics: StudyTopicNote[];
  mcqs: McqQuestion[];
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'Scroll' | 'Relic' | 'Remedy' | 'Currency';
  quantity: number;
  description: string;
}

export interface NpcDef {
  id: string;
  name: string;
  title: string;
  position: [number, number, number];
  rotationY: number;
  robeColor: number;
  accentColor: number;
  skinColor: number;
  hasCrown?: boolean;
  hasStaff?: boolean;
  hasBeard?: boolean;
  dialogues: string[];
}

export interface LandmarkDef {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  color: string;
}

export interface InteractionTarget {
  type: 'npc' | 'scroll' | 'bell' | 'gate';
  id: string;
  label: string;
  distance: number;
}

export interface LoadingProgress {
  percent: number;
  elapsedSec: number;
  estimatedRemainingSec: number | null;
  logs: string[];
  currentAsset: string;
  completedAssets: number;
  totalAssets: number;
  hasError: boolean;
}

export interface PlayerHudState {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  coins: number;
  posX: number;
  posZ: number;
  yaw: number;
  questTargetName: string;
  questTargetDist: number;
  questTargetAngle: number;
}

export interface SaveData {
  xp: number;
  level: number;
  hp: number;
  coins: number;
  completedTaskIds: number[];
  unlockedSlideIds: number[];
  pendingQuizTaskId: number | null;
  masteryQuizPassed: boolean;
  bonusAwarded: boolean;
  scrollCollected: boolean;
  bellRung: boolean;
  quality: GraphicsQuality;
  playerPos: [number, number, number];
  playerYaw: number;
}
