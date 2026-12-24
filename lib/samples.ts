import { DEFAULT_SETTINGS, type Question, type QuestionType, type Quiz } from "./types";

// options: "*" marks a correct answer. For "order", list items in the right order.
const Q = (type: QuestionType, text: string, options: string[], explanation = "", timeLimit = 20): Question => ({
  type, text, explanation, timeLimit, imageUrl: "", videoUrl: "", difficulty: "easy",
  points: type === "poll" ? 0 : 1000,
  options: options.map((o) => ({ text: o.replace(/^\*/, ""), correct: type === "type" || o.startsWith("*") })),
});
const quiz = (title: string, category: string, tags: string[], questions: Question[]): Quiz => ({
  title, category, tags, description: "Sample quiz", status: "published", theme: "dark",
  settings: DEFAULT_SETTINGS, coverUrl: "", difficulty: "easy", visibility: "private", questions,
});

export const SAMPLES: Quiz[] = [
  quiz("Around the world", "General knowledge", ["sample", "all-types"], [
    Q("multiple", "Which planet is known as the Red Planet?", ["Venus", "*Mars", "Jupiter", "Saturn"], "Iron oxide in its soil makes Mars look red."),
    Q("truefalse", "The Pacific is the largest ocean on Earth.", ["*True", "False"]),
    Q("multiselect", "Which of these are mammals?", ["*Whale", "Shark", "*Bat", "Penguin"], "Whales and bats feed their young with milk.", 30),
    Q("type", "What is the capital of Japan?", ["Tokyo"], "", 30),
    Q("order", "Order these from smallest to largest.", ["Ant", "Cat", "Horse", "Elephant"], "", 30),
    Q("poll", "Which subject do you enjoy most?", ["Maths", "Science", "Languages", "Art"]),
  ]),
  quiz("Quick maths", "Maths", ["sample"], [
    Q("multiple", "7 × 8 = ?", ["54", "*56", "58", "64"]),
    Q("truefalse", "17 is a prime number.", ["*True", "False"], "Only 1 and 17 divide it."),
    Q("type", "Half of 90 is…", ["45", "forty five", "forty-five"]),
    Q("order", "Order from smallest to largest.", ["0.2", "1/4", "0.5", "3/4"], "", 30),
  ]),
  quiz("हिंदी ज्ञान", "हिंदी", ["sample", "hindi"], [
    Q("multiple", "भारत की राजधानी क्या है?", ["मुंबई", "*नई दिल्ली", "कोलकाता", "जयपुर"]),
    Q("truefalse", "सूरज पूरब से निकलता है।", ["*सही", "गलत"]),
    Q("multiselect", "इनमें से फल कौन-से हैं?", ["*आम", "आलू", "*केला", "गाजर"]),
    Q("type", "'दिन' का विलोम शब्द लिखिए।", ["रात", "रात्रि"], "", 30),
  ]),
];
