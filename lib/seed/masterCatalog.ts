import type { HabitIcon } from "@/lib/types";

export type SeedChallengeCategory =
  | "streak"
  | "detox"
  | "mental"
  | "physical"
  | "discipline"
  | "consistency"
  | "spiritual"
  | "special";

export type SeedAchievementType =
  | "streak"
  | "detox"
  | "consistency"
  | "special"
  | "phase";

export type SeedAchievementCategory =
  | "mental"
  | "spiritual"
  | "physical"
  | "discipline"
  | "gym"
  | "diet";

export interface MasterAchievementSeed {
  id: string;
  category: SeedAchievementCategory;
  type: SeedAchievementType;
  title: string;
  description: string;
  tagline: string;
  target: number;
  unit: string;
  difficulty: string;
  rarity: string;
  xp: number;
  howToEarn: string[];
  icon: HabitIcon;
}

export interface MasterChallengeSeed {
  id: number;
  defId: string;
  name: string;
  description: string;
  duration: number;
  category: SeedChallengeCategory;
  rules: string;
  difficulty: "easy" | "medium" | "hard";
  xp: number;
}

export const MASTER_ACHIEVEMENTS: MasterAchievementSeed[] = [
  {
    "id": "mental_01",
    "category": "mental",
    "type": "phase",
    "title": "Mindful Minute",
    "description": "Meditate or breathe for 5 min",
    "tagline": "One quiet minute. Eyes closed, mind open.",
    "target": 7,
    "unit": "days",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 15,
    "howToEarn": [
      "Open the Mind tool",
      "Sit still for 5 minutes",
      "Log it before bed"
    ],
    "icon": {
      "ios": "brain.head.profile",
      "android": "psychology",
      "web": "psychology"
    }
  },
  {
    "id": "mental_02",
    "category": "mental",
    "type": "phase",
    "title": "Gratitude Glow",
    "description": "Write 3 gratitudes daily",
    "tagline": "Count your blessings, not your problems.",
    "target": 7,
    "unit": "days",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 15,
    "howToEarn": [
      "Open your journal",
      "Write 3 things you're thankful for",
      "Save the entry"
    ],
    "icon": {
      "ios": "brain.head.profile",
      "android": "psychology",
      "web": "psychology"
    }
  },
  {
    "id": "mental_03",
    "category": "mental",
    "type": "phase",
    "title": "Brain Dump",
    "description": "Do a brain dump",
    "tagline": "Empty your head onto paper. Instant lightness.",
    "target": 5,
    "unit": "times",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 15,
    "howToEarn": [
      "Set a 5 min timer",
      "Write every thought, no filter",
      "Circle the 1 thing that matters"
    ],
    "icon": {
      "ios": "brain.head.profile",
      "android": "psychology",
      "web": "psychology"
    }
  },
  {
    "id": "mental_04",
    "category": "mental",
    "type": "phase",
    "title": "Deep Focus",
    "description": "Finish 25-min focus sessions",
    "tagline": "Phone away. Door closed. World off.",
    "target": 10,
    "unit": "sessions",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 30,
    "howToEarn": [
      "Start a Focus timer",
      "No phone for 25 min",
      "Complete the session"
    ],
    "icon": {
      "ios": "brain.head.profile",
      "android": "psychology",
      "web": "psychology"
    }
  },
  {
    "id": "mental_05",
    "category": "mental",
    "type": "phase",
    "title": "Page Turner",
    "description": "Read 10 pages daily",
    "tagline": "Feed your mind something better than reels.",
    "target": 14,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 30,
    "howToEarn": [
      "Pick a book",
      "Read at least 10 pages",
      "Log the pages"
    ],
    "icon": {
      "ios": "brain.head.profile",
      "android": "psychology",
      "web": "psychology"
    }
  },
  {
    "id": "mental_06",
    "category": "mental",
    "type": "phase",
    "title": "Mood Detective",
    "description": "Do mood check-ins",
    "tagline": "Know your feelings before they run the show.",
    "target": 10,
    "unit": "check-ins",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 20,
    "howToEarn": [
      "Tap Mood check-in",
      "Name your emotion",
      "Note what triggered it"
    ],
    "icon": {
      "ios": "brain.head.profile",
      "android": "psychology",
      "web": "psychology"
    }
  },
  {
    "id": "mental_07",
    "category": "mental",
    "type": "phase",
    "title": "Kind Voice",
    "description": "Replace negative self-talk",
    "tagline": "Talk to yourself like a friend.",
    "target": 7,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 25,
    "howToEarn": [
      "Catch a harsh thought",
      "Rewrite it kindly",
      "Log the swap"
    ],
    "icon": {
      "ios": "brain.head.profile",
      "android": "psychology",
      "web": "psychology"
    }
  },
  {
    "id": "mental_08",
    "category": "mental",
    "type": "phase",
    "title": "Digital Sunset",
    "description": "No screens 1 hr before bed",
    "tagline": "Screens off, sleep on. Your brain will thank you.",
    "target": 7,
    "unit": "nights",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "Set a screen cut-off time",
      "Put the phone away",
      "Confirm in the app"
    ],
    "icon": {
      "ios": "brain.head.profile",
      "android": "psychology",
      "web": "psychology"
    }
  },
  {
    "id": "mental_09",
    "category": "mental",
    "type": "phase",
    "title": "Skill Seeker",
    "description": "Learn something new 15 min",
    "tagline": "A little learning every day compounds fast.",
    "target": 15,
    "unit": "days",
    "difficulty": "Hard",
    "rarity": "epic",
    "xp": 50,
    "howToEarn": [
      "Choose a skill or course",
      "Study for 15 minutes",
      "Log what you learned"
    ],
    "icon": {
      "ios": "brain.head.profile",
      "android": "psychology",
      "web": "psychology"
    }
  },
  {
    "id": "mental_10",
    "category": "mental",
    "type": "phase",
    "title": "Zen Master",
    "description": "Complete a mental task daily",
    "tagline": "30 days of calm. You have rewired your mind.",
    "target": 30,
    "unit": "days",
    "difficulty": "Legend",
    "rarity": "legendary",
    "xp": 100,
    "howToEarn": [
      "Do any 1 mind habit daily",
      "Don't break the chain",
      "Reach 30 days"
    ],
    "icon": {
      "ios": "brain.head.profile",
      "android": "psychology",
      "web": "psychology"
    }
  },
  {
    "id": "spiritual_01",
    "category": "spiritual",
    "type": "special",
    "title": "Fajr Warrior",
    "description": "Pray Fajr on time",
    "tagline": "Beat the alarm, meet the dawn.",
    "target": 7,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 30,
    "howToEarn": [
      "Wake up before Fajr ends",
      "Pray Fajr",
      "Tick it off"
    ],
    "icon": {
      "ios": "moon.stars.fill",
      "android": "nights_stay",
      "web": "nights_stay"
    }
  },
  {
    "id": "spiritual_02",
    "category": "spiritual",
    "type": "special",
    "title": "Five Pillars Day",
    "description": "Pray all 5 salah in a day",
    "tagline": "All five prayers, all on time. A perfect day.",
    "target": 1,
    "unit": "day",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 25,
    "howToEarn": [
      "Pray each salah in its time",
      "Tick each prayer",
      "Complete all 5"
    ],
    "icon": {
      "ios": "moon.stars.fill",
      "android": "nights_stay",
      "web": "nights_stay"
    }
  },
  {
    "id": "spiritual_03",
    "category": "spiritual",
    "type": "special",
    "title": "Salah Streak",
    "description": "All 5 prayers daily",
    "tagline": "Consistency is loved by Allah, even if small.",
    "target": 30,
    "unit": "days",
    "difficulty": "Legend",
    "rarity": "legendary",
    "xp": 100,
    "howToEarn": [
      "Pray all 5 daily",
      "Never skip a tick",
      "Reach 30 days"
    ],
    "icon": {
      "ios": "moon.stars.fill",
      "android": "nights_stay",
      "web": "nights_stay"
    }
  },
  {
    "id": "spiritual_04",
    "category": "spiritual",
    "type": "special",
    "title": "Quran Companion",
    "description": "Read Quran daily",
    "tagline": "A little Quran every day lights up your heart.",
    "target": 14,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "Open the Quran",
      "Read at least 1 page",
      "Log your reading"
    ],
    "icon": {
      "ios": "moon.stars.fill",
      "android": "nights_stay",
      "web": "nights_stay"
    }
  },
  {
    "id": "spiritual_05",
    "category": "spiritual",
    "type": "special",
    "title": "Dhikr Heart",
    "description": "Do dhikr 100 times daily",
    "tagline": "Remember Allah and find peace.",
    "target": 7,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 25,
    "howToEarn": [
      "Open the Dhikr counter",
      "Do SubhanAllah, Alhamdulillah, Allahu Akbar",
      "Reach 100"
    ],
    "icon": {
      "ios": "moon.stars.fill",
      "android": "nights_stay",
      "web": "nights_stay"
    }
  },
  {
    "id": "spiritual_06",
    "category": "spiritual",
    "type": "special",
    "title": "Morning & Evening Azkar",
    "description": "Complete both azkar daily",
    "tagline": "Your daily shield, before sunrise and after Asr.",
    "target": 7,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 30,
    "howToEarn": [
      "Read morning azkar",
      "Read evening azkar",
      "Mark both done"
    ],
    "icon": {
      "ios": "moon.stars.fill",
      "android": "nights_stay",
      "web": "nights_stay"
    }
  },
  {
    "id": "spiritual_07",
    "category": "spiritual",
    "type": "special",
    "title": "Jummah Light",
    "description": "Attend Jummah and read Surah Al-Kahf",
    "tagline": "Friday is special. Dress well, go early, read Kahf.",
    "target": 4,
    "unit": "Fridays",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "Ghusl and go early",
      "Read Surah Al-Kahf",
      "Send salawat"
    ],
    "icon": {
      "ios": "moon.stars.fill",
      "android": "nights_stay",
      "web": "nights_stay"
    }
  },
  {
    "id": "spiritual_08",
    "category": "spiritual",
    "type": "special",
    "title": "Night Whisper",
    "description": "Pray Tahajjud",
    "tagline": "When the world sleeps, your dua is heard.",
    "target": 5,
    "unit": "nights",
    "difficulty": "Hard",
    "rarity": "epic",
    "xp": 60,
    "howToEarn": [
      "Wake in the last third",
      "Pray 2+ rakat",
      "Make dua"
    ],
    "icon": {
      "ios": "moon.stars.fill",
      "android": "nights_stay",
      "web": "nights_stay"
    }
  },
  {
    "id": "spiritual_09",
    "category": "spiritual",
    "type": "special",
    "title": "Sadaqah Spark",
    "description": "Give sadaqah",
    "tagline": "Small giving, big barakah.",
    "target": 10,
    "unit": "times",
    "difficulty": "Hard",
    "rarity": "epic",
    "xp": 50,
    "howToEarn": [
      "Pick a cause",
      "Give any amount",
      "Log it"
    ],
    "icon": {
      "ios": "moon.stars.fill",
      "android": "nights_stay",
      "web": "nights_stay"
    }
  },
  {
    "id": "spiritual_10",
    "category": "spiritual",
    "type": "special",
    "title": "Fasting Friend",
    "description": "Fast Mon/Thu",
    "tagline": "Mondays and Thursdays, the Sunnah way.",
    "target": 8,
    "unit": "fasts",
    "difficulty": "Hard",
    "rarity": "epic",
    "xp": 75,
    "howToEarn": [
      "Make intention the night before",
      "Fast till Maghrib",
      "Break it with a date"
    ],
    "icon": {
      "ios": "moon.stars.fill",
      "android": "nights_stay",
      "web": "nights_stay"
    }
  },
  {
    "id": "physical_01",
    "category": "physical",
    "type": "phase",
    "title": "Step Starter",
    "description": "Walk 5,000 steps",
    "tagline": "Every step counts. Start walking.",
    "target": 7,
    "unit": "days",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 15,
    "howToEarn": [
      "Carry your phone",
      "Hit 5,000 steps",
      "Sync your steps"
    ],
    "icon": {
      "ios": "figure.run",
      "android": "directions_run",
      "web": "directions_run"
    }
  },
  {
    "id": "physical_02",
    "category": "physical",
    "type": "phase",
    "title": "10K Walker",
    "description": "Walk 10,000 steps",
    "tagline": "Ten thousand steps, one stronger you.",
    "target": 10,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "Plan a walk",
      "Hit 10,000 steps",
      "Sync it"
    ],
    "icon": {
      "ios": "figure.run",
      "android": "directions_run",
      "web": "directions_run"
    }
  },
  {
    "id": "physical_03",
    "category": "physical",
    "type": "phase",
    "title": "Hydration Hero",
    "description": "Drink 8 glasses",
    "tagline": "Water first. Everything else later.",
    "target": 7,
    "unit": "days",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 20,
    "howToEarn": [
      "Fill your bottle",
      "Drink 8 glasses",
      "Log water"
    ],
    "icon": {
      "ios": "figure.run",
      "android": "directions_run",
      "web": "directions_run"
    }
  },
  {
    "id": "physical_04",
    "category": "physical",
    "type": "phase",
    "title": "Sleep Champ",
    "description": "Sleep 7+ hours",
    "tagline": "Rest is also a workout.",
    "target": 7,
    "unit": "nights",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 35,
    "howToEarn": [
      "Sleep early",
      "Get 7+ hours",
      "Log wake time"
    ],
    "icon": {
      "ios": "figure.run",
      "android": "directions_run",
      "web": "directions_run"
    }
  },
  {
    "id": "physical_05",
    "category": "physical",
    "type": "phase",
    "title": "Morning Stretch",
    "description": "Stretch 5 min on waking",
    "tagline": "Wake the body gently.",
    "target": 10,
    "unit": "days",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 20,
    "howToEarn": [
      "Roll out of bed",
      "Stretch 5 min",
      "Tick it"
    ],
    "icon": {
      "ios": "figure.run",
      "android": "directions_run",
      "web": "directions_run"
    }
  },
  {
    "id": "physical_06",
    "category": "physical",
    "type": "phase",
    "title": "Sun Seeker",
    "description": "Get 10 min of morning sun",
    "tagline": "Ten minutes of sunlight resets your body clock.",
    "target": 7,
    "unit": "days",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 15,
    "howToEarn": [
      "Step outside after Fajr",
      "Stay 10 min",
      "Log it"
    ],
    "icon": {
      "ios": "figure.run",
      "android": "directions_run",
      "web": "directions_run"
    }
  },
  {
    "id": "physical_07",
    "category": "physical",
    "type": "phase",
    "title": "Clean Plate",
    "description": "Eat no junk food",
    "tagline": "Eat real food. Skip the junk.",
    "target": 7,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "Plan healthy meals",
      "Avoid fast food and sugar",
      "Mark the day clean"
    ],
    "icon": {
      "ios": "figure.run",
      "android": "directions_run",
      "web": "directions_run"
    }
  },
  {
    "id": "physical_08",
    "category": "physical",
    "type": "phase",
    "title": "Cardio Spark",
    "description": "Do 20-min cardio",
    "tagline": "Get the heart pumping.",
    "target": 8,
    "unit": "sessions",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 35,
    "howToEarn": [
      "Run, cycle or skip",
      "Go 20 min",
      "Log it"
    ],
    "icon": {
      "ios": "figure.run",
      "android": "directions_run",
      "web": "directions_run"
    }
  },
  {
    "id": "physical_09",
    "category": "physical",
    "type": "phase",
    "title": "Stair Climber",
    "description": "Take stairs instead of lift",
    "tagline": "Skip the lift. Take the stairs.",
    "target": 10,
    "unit": "days",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 15,
    "howToEarn": [
      "Choose stairs",
      "Do it all day",
      "Tick it"
    ],
    "icon": {
      "ios": "figure.run",
      "android": "directions_run",
      "web": "directions_run"
    }
  },
  {
    "id": "physical_10",
    "category": "physical",
    "type": "phase",
    "title": "Body Reboot",
    "description": "Complete a physical habit daily",
    "tagline": "30 days of caring for your body.",
    "target": 30,
    "unit": "days",
    "difficulty": "Legend",
    "rarity": "legendary",
    "xp": 100,
    "howToEarn": [
      "Do any 1 body habit daily",
      "Keep the chain",
      "Reach 30 days"
    ],
    "icon": {
      "ios": "figure.run",
      "android": "directions_run",
      "web": "directions_run"
    }
  },
  {
    "id": "discipline_01",
    "category": "discipline",
    "type": "streak",
    "title": "Rise & Shine",
    "description": "Wake up with no snooze",
    "tagline": "Get up on the first alarm. No negotiations.",
    "target": 7,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 25,
    "howToEarn": [
      "Set your alarm",
      "Get up immediately",
      "Log it"
    ],
    "icon": {
      "ios": "shield.checkered",
      "android": "security",
      "web": "security"
    }
  },
  {
    "id": "discipline_02",
    "category": "discipline",
    "type": "streak",
    "title": "Bed Maker",
    "description": "Make your bed",
    "tagline": "Win the first small task, win the day.",
    "target": 14,
    "unit": "days",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 15,
    "howToEarn": [
      "Fold the blanket",
      "Fix the pillows",
      "Tick it"
    ],
    "icon": {
      "ios": "shield.checkered",
      "android": "security",
      "web": "security"
    }
  },
  {
    "id": "discipline_03",
    "category": "discipline",
    "type": "streak",
    "title": "Tomorrow Planner",
    "description": "Plan tomorrow's top 3",
    "tagline": "Plan tonight, own tomorrow.",
    "target": 10,
    "unit": "nights",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 25,
    "howToEarn": [
      "Write 3 priorities",
      "Set times",
      "Save the plan"
    ],
    "icon": {
      "ios": "shield.checkered",
      "android": "security",
      "web": "security"
    }
  },
  {
    "id": "discipline_04",
    "category": "discipline",
    "type": "streak",
    "title": "Cold Warrior",
    "description": "Take a cold shower",
    "tagline": "Be uncomfortable on purpose.",
    "target": 7,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "End with 30s cold",
      "Breathe slowly",
      "Log it"
    ],
    "icon": {
      "ios": "shield.checkered",
      "android": "security",
      "web": "security"
    }
  },
  {
    "id": "discipline_05",
    "category": "discipline",
    "type": "streak",
    "title": "Promise Keeper",
    "description": "Complete all daily tasks",
    "tagline": "Keep your word to yourself.",
    "target": 7,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "List today's tasks",
      "Finish them all",
      "Mark the day"
    ],
    "icon": {
      "ios": "shield.checkered",
      "android": "security",
      "web": "security"
    }
  },
  {
    "id": "discipline_06",
    "category": "discipline",
    "type": "streak",
    "title": "Deadline Slayer",
    "description": "Finish tasks before deadline",
    "tagline": "Finish before it's due.",
    "target": 10,
    "unit": "tasks",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 35,
    "howToEarn": [
      "Set a deadline",
      "Finish early",
      "Check it off"
    ],
    "icon": {
      "ios": "shield.checkered",
      "android": "security",
      "web": "security"
    }
  },
  {
    "id": "discipline_07",
    "category": "discipline",
    "type": "streak",
    "title": "Phone-Free Meal",
    "description": "No phone during meals",
    "tagline": "Eat. Taste. Be present.",
    "target": 10,
    "unit": "meals",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 25,
    "howToEarn": [
      "Put the phone away",
      "Eat mindfully",
      "Confirm it"
    ],
    "icon": {
      "ios": "shield.checkered",
      "android": "security",
      "web": "security"
    }
  },
  {
    "id": "discipline_08",
    "category": "discipline",
    "type": "streak",
    "title": "Budget Boss",
    "description": "Track daily expenses",
    "tagline": "Control money before it controls you.",
    "target": 14,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 30,
    "howToEarn": [
      "Write every spend",
      "Review at night",
      "Log it"
    ],
    "icon": {
      "ios": "shield.checkered",
      "android": "security",
      "web": "security"
    }
  },
  {
    "id": "discipline_09",
    "category": "discipline",
    "type": "streak",
    "title": "No Excuses",
    "description": "Do your habit on a hard day",
    "tagline": "Skip nothing. Even on lazy days.",
    "target": 5,
    "unit": "times",
    "difficulty": "Hard",
    "rarity": "epic",
    "xp": 50,
    "howToEarn": [
      "Feel lazy? Do it anyway",
      "Finish the habit",
      "Log the win"
    ],
    "icon": {
      "ios": "shield.checkered",
      "android": "security",
      "web": "security"
    }
  },
  {
    "id": "discipline_10",
    "category": "discipline",
    "type": "streak",
    "title": "Iron Will",
    "description": "Keep a discipline streak",
    "tagline": "60 days of unbroken discipline.",
    "target": 60,
    "unit": "days",
    "difficulty": "Legend",
    "rarity": "legendary",
    "xp": 150,
    "howToEarn": [
      "Do all core habits daily",
      "Never reset",
      "Reach 60 days"
    ],
    "icon": {
      "ios": "shield.checkered",
      "android": "security",
      "web": "security"
    }
  },
  {
    "id": "gym_01",
    "category": "gym",
    "type": "consistency",
    "title": "First Rep",
    "description": "Complete your first workout",
    "tagline": "Every legend started with rep one.",
    "target": 1,
    "unit": "workout",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 10,
    "howToEarn": [
      "Open Gym tab",
      "Start a workout",
      "Finish and log it"
    ],
    "icon": {
      "ios": "dumbbell.fill",
      "android": "fitness_center",
      "web": "fitness_center"
    }
  },
  {
    "id": "gym_02",
    "category": "gym",
    "type": "consistency",
    "title": "Iron Regular",
    "description": "Workout 3x a week",
    "tagline": "Gym is not a mood, it's a routine.",
    "target": 4,
    "unit": "weeks",
    "difficulty": "Hard",
    "rarity": "epic",
    "xp": 50,
    "howToEarn": [
      "Pick 3 workout days",
      "Show up",
      "Finish the week"
    ],
    "icon": {
      "ios": "dumbbell.fill",
      "android": "fitness_center",
      "web": "fitness_center"
    }
  },
  {
    "id": "gym_03",
    "category": "gym",
    "type": "consistency",
    "title": "Warm-Up Wise",
    "description": "Warm up before lifting",
    "tagline": "Prepare first, lift safe.",
    "target": 10,
    "unit": "workouts",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 20,
    "howToEarn": [
      "Do 5-10 min warm-up",
      "Then lift",
      "Log it"
    ],
    "icon": {
      "ios": "dumbbell.fill",
      "android": "fitness_center",
      "web": "fitness_center"
    }
  },
  {
    "id": "gym_04",
    "category": "gym",
    "type": "consistency",
    "title": "PR Breaker",
    "description": "Set personal records",
    "tagline": "Beat the number you set last time.",
    "target": 5,
    "unit": "PRs",
    "difficulty": "Hard",
    "rarity": "epic",
    "xp": 60,
    "howToEarn": [
      "Pick a lift",
      "Beat your best",
      "Log the PR"
    ],
    "icon": {
      "ios": "dumbbell.fill",
      "android": "fitness_center",
      "web": "fitness_center"
    }
  },
  {
    "id": "gym_05",
    "category": "gym",
    "type": "consistency",
    "title": "Leg Day Legend",
    "description": "Complete leg days",
    "tagline": "No skipping the best day.",
    "target": 8,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "Squat or press",
      "Finish all sets",
      "Log it"
    ],
    "icon": {
      "ios": "dumbbell.fill",
      "android": "fitness_center",
      "web": "fitness_center"
    }
  },
  {
    "id": "gym_06",
    "category": "gym",
    "type": "consistency",
    "title": "Push Pull Pro",
    "description": "Finish push and pull sessions",
    "tagline": "Balanced body, balanced life.",
    "target": 10,
    "unit": "sessions",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 35,
    "howToEarn": [
      "Alternate push and pull",
      "Complete all sets",
      "Log it"
    ],
    "icon": {
      "ios": "dumbbell.fill",
      "android": "fitness_center",
      "web": "fitness_center"
    }
  },
  {
    "id": "gym_07",
    "category": "gym",
    "type": "consistency",
    "title": "Protein Power",
    "description": "Hit protein goal",
    "tagline": "Fuel muscle, recover better.",
    "target": 14,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "Set your protein goal",
      "Eat to hit it",
      "Log it"
    ],
    "icon": {
      "ios": "dumbbell.fill",
      "android": "fitness_center",
      "web": "fitness_center"
    }
  },
  {
    "id": "gym_08",
    "category": "gym",
    "type": "consistency",
    "title": "Monday Warrior",
    "description": "Workout on Mondays",
    "tagline": "Start the week strong.",
    "target": 6,
    "unit": "Mondays",
    "difficulty": "Hard",
    "rarity": "epic",
    "xp": 45,
    "howToEarn": [
      "Plan Monday",
      "Go to the gym",
      "Log it"
    ],
    "icon": {
      "ios": "dumbbell.fill",
      "android": "fitness_center",
      "web": "fitness_center"
    }
  },
  {
    "id": "gym_09",
    "category": "gym",
    "type": "consistency",
    "title": "Overload Mode",
    "description": "Increase weight or reps",
    "tagline": "Add a little more each time.",
    "target": 8,
    "unit": "times",
    "difficulty": "Hard",
    "rarity": "epic",
    "xp": 55,
    "howToEarn": [
      "Check last session",
      "Add weight or reps",
      "Log it"
    ],
    "icon": {
      "ios": "dumbbell.fill",
      "android": "fitness_center",
      "web": "fitness_center"
    }
  },
  {
    "id": "gym_10",
    "category": "gym",
    "type": "consistency",
    "title": "100 Club",
    "description": "Complete workouts",
    "tagline": "One hundred workouts. You are the gym.",
    "target": 100,
    "unit": "workouts",
    "difficulty": "Legend",
    "rarity": "legendary",
    "xp": 200,
    "howToEarn": [
      "Keep showing up",
      "Log each session",
      "Reach 100"
    ],
    "icon": {
      "ios": "dumbbell.fill",
      "android": "fitness_center",
      "web": "fitness_center"
    }
  },
  {
    "id": "diet_01",
    "category": "diet",
    "type": "detox",
    "title": "Sugar Free",
    "description": "No added sugar for 7 days",
    "tagline": "Say no to the sweet trap. Your energy will thank you.",
    "target": 7,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 30,
    "howToEarn": [
      "Skip sweets, sugary tea and desserts",
      "Check labels for added sugar",
      "Mark the day sugar-free"
    ],
    "icon": {
      "ios": "leaf.fill",
      "android": "eco",
      "web": "eco"
    }
  },
  {
    "id": "diet_02",
    "category": "diet",
    "type": "detox",
    "title": "Soda Quitter",
    "description": "No soft drinks or juice packs",
    "tagline": "Water, not fizz. Cut liquid calories for good.",
    "target": 10,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 25,
    "howToEarn": [
      "Replace soda with water or green tea",
      "Skip packed juices",
      "Tick the day"
    ],
    "icon": {
      "ios": "leaf.fill",
      "android": "eco",
      "web": "eco"
    }
  },
  {
    "id": "diet_03",
    "category": "diet",
    "type": "detox",
    "title": "Protein Plate",
    "description": "Protein in every meal",
    "tagline": "Protein keeps you full and your muscles happy.",
    "target": 7,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 30,
    "howToEarn": [
      "Add eggs, chicken, daal or yogurt",
      "Do it for all main meals",
      "Log your meals"
    ],
    "icon": {
      "ios": "leaf.fill",
      "android": "eco",
      "web": "eco"
    }
  },
  {
    "id": "diet_04",
    "category": "diet",
    "type": "detox",
    "title": "Green Plate",
    "description": "Veggies in 2 meals daily",
    "tagline": "Half your plate should look like a garden.",
    "target": 10,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 35,
    "howToEarn": [
      "Fill half the plate with veggies",
      "Do it at lunch and dinner",
      "Tick the day"
    ],
    "icon": {
      "ios": "leaf.fill",
      "android": "eco",
      "web": "eco"
    }
  },
  {
    "id": "diet_05",
    "category": "diet",
    "type": "detox",
    "title": "Fruit First",
    "description": "Eat 1 fruit daily",
    "tagline": "Nature's candy, one a day keeps cravings away.",
    "target": 14,
    "unit": "days",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 20,
    "howToEarn": [
      "Pick a fresh fruit",
      "Eat it instead of a snack",
      "Log it"
    ],
    "icon": {
      "ios": "leaf.fill",
      "android": "eco",
      "web": "eco"
    }
  },
  {
    "id": "diet_06",
    "category": "diet",
    "type": "detox",
    "title": "Water Before Meals",
    "description": "Drink water before meals",
    "tagline": "A glass first, a smaller appetite after.",
    "target": 10,
    "unit": "days",
    "difficulty": "Easy",
    "rarity": "common",
    "xp": 20,
    "howToEarn": [
      "Drink 1 glass 15 min before eating",
      "Do it before every main meal",
      "Tick the day"
    ],
    "icon": {
      "ios": "leaf.fill",
      "android": "eco",
      "web": "eco"
    }
  },
  {
    "id": "diet_07",
    "category": "diet",
    "type": "detox",
    "title": "Sunnah Thirds",
    "description": "Eat in thirds, stop before full",
    "tagline": "A third food, a third water, a third air.",
    "target": 10,
    "unit": "meals",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "Eat slowly with Bismillah",
      "Stop before you feel stuffed",
      "Log the meal"
    ],
    "icon": {
      "ios": "leaf.fill",
      "android": "eco",
      "web": "eco"
    }
  },
  {
    "id": "diet_08",
    "category": "diet",
    "type": "detox",
    "title": "Home Chef",
    "description": "No outside food",
    "tagline": "Cook it yourself. You control every ingredient.",
    "target": 14,
    "unit": "days",
    "difficulty": "Hard",
    "rarity": "epic",
    "xp": 45,
    "howToEarn": [
      "Cook or pack your meals",
      "Skip fast food and delivery",
      "Mark the day"
    ],
    "icon": {
      "ios": "leaf.fill",
      "android": "eco",
      "web": "eco"
    }
  },
  {
    "id": "diet_09",
    "category": "diet",
    "type": "detox",
    "title": "Meal Logger",
    "description": "Log all meals",
    "tagline": "What you track, you improve.",
    "target": 14,
    "unit": "days",
    "difficulty": "Medium",
    "rarity": "rare",
    "xp": 40,
    "howToEarn": [
      "Log breakfast, lunch and dinner",
      "Include snacks",
      "Save at night"
    ],
    "icon": {
      "ios": "leaf.fill",
      "android": "eco",
      "web": "eco"
    }
  },
  {
    "id": "diet_10",
    "category": "diet",
    "type": "detox",
    "title": "Goal Crusher",
    "description": "Reach your weight goal",
    "tagline": "The scale finally moves. You earned this one.",
    "target": 1,
    "unit": "goal",
    "difficulty": "Legend",
    "rarity": "legendary",
    "xp": 150,
    "howToEarn": [
      "Set a target weight",
      "Log your weight weekly",
      "Hit your goal"
    ],
    "icon": {
      "ios": "leaf.fill",
      "android": "eco",
      "web": "eco"
    }
  }
];

function normalizeChallengeDiff(d: string): "easy" | "medium" | "hard" {
  const low = d.toLowerCase();
  if (low === "easy") return "easy";
  if (low === "medium") return "medium";
  return "hard";
}

function challengeCatFor(cat: SeedAchievementCategory): SeedChallengeCategory {
  if (cat === "mental") return "mental";
  if (cat === "spiritual") return "spiritual";
  if (cat === "physical" || cat === "gym") return "physical";
  if (cat === "diet") return "detox";
  return "discipline";
}

/**
 * Challenges ordered progressively by duration (1d -> 4d -> 5d -> 7d -> 10d -> 14d -> 30d -> 60d -> 100d)
 * and XP ascending so Day-1 users unlock quick early wins before scaling to Legend tiers.
 */
export const MASTER_CHALLENGES: MasterChallengeSeed[] = [...MASTER_ACHIEVEMENTS]
  .sort((a, b) => Math.max(1, a.target) - Math.max(1, b.target) || a.xp - b.xp)
  .map((a, i, sorted) => {
    // A challenge is a streak of good days, so it is named after that. What the badge it comes
    // from needs is shown in Badges.
    const duration = Math.max(1, a.target);
    const sameLength = sorted.filter((x) => Math.max(1, x.target) === duration);
    const round = sameLength.length > 1 ? ` (${sameLength.indexOf(a) + 1} of ${sameLength.length})` : "";
    return {
      id: i + 1,
      defId: a.id,
      name: `${duration}-day streak${round}`,
      description: `Finish at least half your habits ${
        duration > 1 ? `${duration} days in a row` : "in one day"
      }`,
      duration,
      category: challengeCatFor(a.category),
      rules: a.tagline,
      difficulty: normalizeChallengeDiff(a.difficulty),
      xp: a.xp,
    };
  });
