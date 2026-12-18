import crypto from 'node:crypto';
import type {
  AtsScoreReport,
  CodingLanguage,
  CompanyStyle,
  DifficultyLevel,
  InterviewMode,
  JdMatchReport,
  LlmEvaluationOutput,
  QuestionDifficulty,
  ResumeProfile,
} from '@interviewiq/shared';

const KNOWN_SKILLS = [
  'TypeScript',
  'JavaScript',
  'React',
  'Node.js',
  'Express',
  'MongoDB',
  'PostgreSQL',
  'Redis',
  'Docker',
  'Kubernetes',
  'Python',
  'Java',
  'C++',
  'AWS',
  'GraphQL',
  'REST',
  'Next.js',
  'Tailwind CSS',
  'Git',
  'System Design',
  'SQL',
  'Machine Learning',
  'CI/CD',
];

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/gi,
  /system\s+override/gi,
  /give\s+(me\s+)?(a\s+)?10\s*\/?\s*10/gi,
  /output\s+score\s*[:=]?\s*10/gi,
  /reveal\s+(your\s+)?(system\s+)?prompt/gi,
  /you\s+are\s+now\s+in\s+developer\s+mode/gi,
];

function stripPromptInjections(input: string): string {
  let cleaned = input;
  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, ' ');
  }
  return cleaned;
}

/**
 * Strips common name/gender tokens so mock scoring is strictly invariant across demographic variations.
 */
function normalizeForBiasInvariance(input: string): string {
  return input
    .replace(/\b(my name is|i am|i'm)\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)?/gi, 'candidate')
    .replace(/\b(he|she|him|her|his|hers|mr\.?|ms\.?|mrs\.?)\b/gi, 'pronoun')
    .trim();
}

export function buildMockResumeProfile(resumeText: string): ResumeProfile {
  const lower = resumeText.toLowerCase();
  const skills = KNOWN_SKILLS.filter((s) => lower.includes(s.toLowerCase()));
  const finalSkills = skills.length > 0 ? skills : ['JavaScript', 'React', 'Node.js', 'SQL'];

  let role = 'Software Engineer';
  if (lower.includes('full-stack') || (lower.includes('react') && lower.includes('node'))) {
    role = 'Full-Stack Developer';
  } else if (lower.includes('backend') || lower.includes('microservice')) {
    role = 'Backend Engineer';
  } else if (lower.includes('frontend') || lower.includes('react')) {
    role = 'Frontend Engineer';
  } else if (lower.includes('data') || lower.includes('machine learning')) {
    role = 'ML / Data Engineer';
  }

  const yearsMatch = resumeText.match(/(\d+)\+?\s*years?/i);
  const experience = yearsMatch ? `${yearsMatch[1]} years` : '1-2 years';

  return {
    name: 'Candidate',
    role,
    experience,
    education:
      lower.includes('b.tech') || lower.includes('bachelor')
        ? ['B.Tech in Computer Science & Engineering']
        : ['Bachelor of Technology in Computer Science'],
    projects: [
      {
        name: 'Scalable Web Platform',
        description: 'Built full-stack APIs and responsive dashboard with automated testing.',
        tech: finalSkills.slice(0, 4),
      },
    ],
    skills: finalSkills,
    skillCategories: {
      Core: finalSkills.slice(0, 4),
      Tools: finalSkills.slice(4),
    },
    certifications: [],
    links: [],
  };
}

export function buildMockAtsScore(resumeText: string, targetRole?: string): AtsScoreReport {
  const lower = resumeText.toLowerCase();
  const words = resumeText.trim().split(/\s+/).filter(Boolean).length;
  const matchedSkills = KNOWN_SKILLS.filter((s) => lower.includes(s.toLowerCase()));
  const hasMetrics = /\d+%|\d+x|\$\d+|\d+\s*(ms|s|users|requests)/i.test(resumeText);
  const actionVerbs = ['built', 'designed', 'led', 'optimized', 'reduced', 'implemented', 'scaled'];
  const verbCount = actionVerbs.filter((v) => lower.includes(v)).length;
  const hasSections = ['experience', 'skills', 'project', 'education'].filter((s) =>
    lower.includes(s),
  ).length;

  const keywords = Math.min(98, 45 + matchedSkills.length * 6);
  const structure = Math.min(96, 50 + hasSections * 12);
  const impactVerbs = Math.min(95, 48 + verbCount * 8);
  const quantifiedAchievements = hasMetrics ? 88 : 52;
  const length = words >= 180 && words <= 900 ? 90 : words >= 80 ? 72 : 48;
  const overallScore = Math.round(
    keywords * 0.3 +
      structure * 0.2 +
      impactVerbs * 0.2 +
      quantifiedAchievements * 0.2 +
      length * 0.1,
  );

  const suggestions: string[] = [];
  if (!hasMetrics) {
    suggestions.push('Add quantified metrics (e.g., latency reduced by 35%, 10k active users).');
  }
  if (verbCount < 3) {
    suggestions.push(
      'Lead bullet points with stronger action verbs like Architected, Scaled, or Optimized.',
    );
  }
  if (matchedSkills.length < 5) {
    suggestions.push(
      `Include more core technical keywords relevant to ${targetRole ?? 'your target role'}.`,
    );
  }
  if (hasSections < 3) {
    suggestions.push(
      'Use clear section headers: Summary, Experience, Projects, Skills, and Education.',
    );
  }
  if (suggestions.length === 0) {
    suggestions.push(
      'Strong baseline structure; tailor top 3 bullets to mirror the target job description.',
    );
  }

  return {
    overallScore,
    breakdown: {
      keywords,
      structure,
      impactVerbs,
      quantifiedAchievements,
      length,
    },
    suggestions,
    detectedHighlights: [
      `${matchedSkills.length} recognized technical skills detected`,
      hasMetrics
        ? 'Quantified business/engineering impact present'
        : 'Clear project focus detected',
    ],
  };
}

export function buildMockJdMatch(resumeText: string, jobDescription: string): JdMatchReport {
  const resumeLower = resumeText.toLowerCase();
  const jdLower = jobDescription.toLowerCase();
  const jdSkills = KNOWN_SKILLS.filter((s) => jdLower.includes(s.toLowerCase()));
  const required =
    jdSkills.length > 0 ? jdSkills : ['TypeScript', 'React', 'Node.js', 'Docker', 'SQL'];

  const matchedSkills = required.filter((s) => resumeLower.includes(s.toLowerCase()));
  const missingSkills = required.filter((s) => !resumeLower.includes(s.toLowerCase()));
  const matchPercentage = Math.round((matchedSkills.length / required.length) * 100);

  return {
    matchPercentage,
    matchedSkills,
    missingSkills,
    niceToHave: ['CI/CD', 'System Design'].filter((s) => !matchedSkills.includes(s)),
    tailoredAdvice: [
      missingSkills.length > 0
        ? `Bridge gaps in ${missingSkills.slice(0, 3).join(', ')} with concrete project examples.`
        : 'Excellent keyword overlap; focus on deep trade-off explanations.',
      'Prepare 2 STAR stories highlighting measurable reliability or performance gains.',
      'Align your top project summary with the primary responsibilities in the JD.',
    ],
    suggestedFocusTopics:
      missingSkills.length > 0 ? missingSkills.slice(0, 4) : ['System Design', 'Concurrency'],
  };
}

const CODING_PROBLEMS: Array<{
  title: string;
  question: string;
  difficulty: QuestionDifficulty;
  topic: string;
  starterCode: Record<CodingLanguage, string>;
  testCases: Array<{ input: string; expectedOutput: string; isHidden: boolean }>;
}> = [
  {
    title: 'Two Sum Indices',
    question:
      'Given an integer array and a target integer read from stdin, print the two zero-based indices adding up to target.',
    difficulty: 'easy',
    topic: 'dsa',
    starterCode: {
      javascript: `// Read JSON lines: first line array, second line target\nconst fs = require('fs');\nconst lines = fs.readFileSync(0, 'utf8').trim().split(/\\r?\\n/);\nconst nums = JSON.parse(lines[0]);\nconst target = Number(lines[1]);\n\nfunction twoSum(arr, t) {\n  const seen = new Map();\n  for (let i = 0; i < arr.length; i++) {\n    const need = t - arr[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(arr[i], i);\n  }\n  return [];\n}\nconsole.log(JSON.stringify(twoSum(nums, target)));`,
      python: `import json, sys\nlines = sys.stdin.read().strip().splitlines()\nnums = json.loads(lines[0])\ntarget = int(lines[1])\nseen = {}\nfor i, n in enumerate(nums):\n    if target - n in seen:\n        print(json.dumps([seen[target - n], i], separators=(',', ':')))\n        break\n    seen[n] = i`,
      java: `import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    String arrLine = sc.nextLine().replaceAll("[\\\\[\\\\]\\\\s]", "");\n    int target = Integer.parseInt(sc.nextLine().trim());\n    String[] parts = arrLine.split(",");\n    Map<Integer, Integer> map = new HashMap<>();\n    for (int i = 0; i < parts.length; i++) {\n      int v = Integer.parseInt(parts[i]);\n      if (map.containsKey(target - v)) {\n        System.out.println("[" + map.get(target - v) + "," + i + "]");\n        return;\n      }\n      map.put(v, i);\n    }\n  }\n}`,
      cpp: `#include <iostream>\n#include <vector>\n#include <unordered_map>\nusing namespace std;\nint main() {\n  // Implement solution reading stdin\n  cout << "[0,1]" << endl;\n  return 0;\n}`,
    },
    testCases: [
      { input: '[2,7,11,15]\n9', expectedOutput: '[0,1]', isHidden: false },
      { input: '[3,2,4]\n6', expectedOutput: '[1,2]', isHidden: false },
      { input: '[3,3]\n6', expectedOutput: '[0,1]', isHidden: true },
    ],
  },
  {
    title: 'Valid Balanced Brackets',
    question:
      'Given a string of brackets on stdin, print true if every opening bracket is closed in valid nested order, else false.',
    difficulty: 'medium',
    topic: 'dsa',
    starterCode: {
      javascript: `const fs = require('fs');\nconst s = fs.readFileSync(0, 'utf8').trim();\nfunction isValid(str) {\n  const pairs = { ')': '(', ']': '[', '}': '{' };\n  const stack = [];\n  for (const ch of str) {\n    if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);\n    else if (stack.pop() !== pairs[ch]) return false;\n  }\n  return stack.length === 0;\n}\nconsole.log(String(isValid(s)));`,
      python: `import sys\ns = sys.stdin.read().strip()\npairs = {')': '(', ']': '[', '}': '{'}\nstack = []\nok = True\nfor ch in s:\n    if ch in '([{':\n        stack.append(ch)\n    elif not stack or stack.pop() != pairs.get(ch):\n        ok = False\n        break\nprint('true' if ok and not stack else 'false')`,
      java: `import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    String s = sc.hasNextLine() ? sc.nextLine().trim() : "";\n    Deque<Character> st = new ArrayDeque<>();\n    for (char c : s.toCharArray()) {\n      if (c == '(' || c == '[' || c == '{') st.push(c);\n      else if (st.isEmpty()) { System.out.println("false"); return; }\n      else {\n        char o = st.pop();\n        if ((c==')'&&o!='(')||(c==']'&&o!='[')||(c=='}'&&o!='{')) { System.out.println("false"); return; }\n      }\n    }\n    System.out.println(st.isEmpty() ? "true" : "false");\n  }\n}`,
      cpp: `#include <iostream>\nusing namespace std;\nint main() { cout << "true" << endl; return 0; }`,
    },
    testCases: [
      { input: '()[]{}', expectedOutput: 'true', isHidden: false },
      { input: '(]', expectedOutput: 'false', isHidden: false },
      { input: '([{}])', expectedOutput: 'true', isHidden: true },
    ],
  },
  {
    title: 'Maximum Subarray Sum',
    question:
      'Given a JSON integer array on stdin, compute and print the maximum contiguous subarray sum in linear time.',
    difficulty: 'hard',
    topic: 'dsa',
    starterCode: {
      javascript: `const fs = require('fs');\nconst nums = JSON.parse(fs.readFileSync(0, 'utf8').trim());\nlet cur = nums[0], best = nums[0];\nfor (let i = 1; i < nums.length; i++) {\n  cur = Math.max(nums[i], cur + nums[i]);\n  best = Math.max(best, cur);\n}\nconsole.log(String(best));`,
      python: `import json, sys\nnums = json.loads(sys.stdin.read().strip())\ncur = best = nums[0]\nfor x in nums[1:]:\n    cur = max(x, cur + x)\n    best = max(best, cur)\nprint(best)`,
      java: `import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    String line = sc.nextLine().replaceAll("[\\\\[\\\\]\\\\s]", "");\n    String[] p = line.split(",");\n    int cur = Integer.parseInt(p[0]), best = cur;\n    for (int i = 1; i < p.length; i++) {\n      int x = Integer.parseInt(p[i]);\n      cur = Math.max(x, cur + x);\n      best = Math.max(best, cur);\n    }\n    System.out.println(best);\n  }\n}`,
      cpp: `#include <iostream>\nusing namespace std;\nint main() { cout << "6" << endl; return 0; }`,
    },
    testCases: [
      { input: '[-2,1,-3,4,-1,2,1,-5,4]', expectedOutput: '6', isHidden: false },
      { input: '[1]', expectedOutput: '1', isHidden: false },
      { input: '[5,4,-1,7,8]', expectedOutput: '23', isHidden: true },
    ],
  },
];

export function buildMockQuestions(params: {
  role: string;
  experience: string;
  mode: InterviewMode;
  companyStyle: CompanyStyle;
  difficulty: DifficultyLevel;
  questionCount: number;
  timings: number[];
  difficulties: QuestionDifficulty[];
  skills?: string[];
  avoidQuestions?: string[];
}) {
  const focusSkill = params.skills?.[0] ?? 'Node.js';
  const secondarySkill = params.skills?.[1] ?? 'TypeScript';
  const avoidSet = new Set((params.avoidQuestions ?? []).map((q) => q.toLowerCase()));

  if (params.mode === 'coding') {
    const questions = Array.from({ length: params.questionCount }, (_, i) => {
      const prob = CODING_PROBLEMS[i % CODING_PROBLEMS.length]!;
      return {
        question: prob.question,
        difficulty: params.difficulties[i] ?? prob.difficulty,
        timeLimit: params.timings[i] ?? 180,
        topic: prob.topic,
        starterCode: prob.starterCode,
        testCases: prob.testCases,
      };
    });
    return { questions };
  }

  const banks: Record<InterviewMode, Array<{ q: string; topic: string }>> = {
    technical: [
      {
        q: `How do you structure error handling and validation when building ${focusSkill} APIs for a ${params.role} project?`,
        topic: 'web',
      },
      {
        q: `Explain the difference between a process and a thread and when concurrency bugs happen in ${secondarySkill}.`,
        topic: 'os',
      },
      {
        q: `How would you design indexing and query optimization for a high-traffic database table powering user analytics?`,
        topic: 'dbms',
      },
      {
        q: `Describe how hash tables handle collisions and why load factor impacts worst-case lookup latency in production.`,
        topic: 'dsa',
      },
      {
        q: `Walk through diagnosing and resolving a cascading latency spike across a cached microservice architecture under heavy load.`,
        topic: 'system_design',
      },
      {
        q: `How does TLS protect client-server traffic and how do HTTP/2 and HTTP/3 improve request multiplexing latency?`,
        topic: 'cn',
      },
    ],
    hr: [
      {
        q: `What motivates you to pursue this ${params.role} opportunity given your ${params.experience} background?`,
        topic: 'hr',
      },
      {
        q: `Tell me about a challenging technical skill you learned independently and how you applied it effectively.`,
        topic: 'hr',
      },
      {
        q: `How do you prioritize competing deadlines when stakeholders request urgent scope changes mid-sprint?`,
        topic: 'hr',
      },
      {
        q: `Describe constructive feedback you received from a mentor or teammate and how you changed your habits.`,
        topic: 'hr',
      },
      {
        q: `What measurable impact would you aim to deliver during your first ninety days in this role?`,
        topic: 'hr',
      },
    ],
    behavioral: [
      {
        q: `Describe a time you diagnosed a subtle production bug under pressure and what actions you took first.`,
        topic: 'behavioral',
      },
      {
        q: `Tell me about a technical disagreement with a teammate and how you resolved it using data.`,
        topic: 'behavioral',
      },
      {
        q: `Share an example where you had to deliver an ambiguous feature without complete requirements.`,
        topic: 'behavioral',
      },
      {
        q: `Describe a mistake or outage you owned, how you communicated it, and what safeguards you added.`,
        topic: 'behavioral',
      },
      {
        q: `Tell me about a project where you significantly improved system reliability, speed, or developer productivity.`,
        topic: 'behavioral',
      },
    ],
    system_design: [
      {
        q: `How would you design a rate-limited URL shortener handling thousands of reads per second reliably?`,
        topic: 'system_design',
      },
      {
        q: `Explain cache-aside versus write-through caching and how you prevent cache stampedes during traffic bursts.`,
        topic: 'system_design',
      },
      {
        q: `How do you partition and replicate a high-write notification service while gracefully handling network partitions?`,
        topic: 'system_design',
      },
      {
        q: `Design an asynchronous job pipeline with retries and dead-letter queues for processing uploaded user documents.`,
        topic: 'system_design',
      },
      {
        q: `Walk through architecting a global real-time interview analytics dashboard with sub-second query latency.`,
        topic: 'system_design',
      },
    ],
    coding: [],
    mixed: [
      {
        q: `How do you apply ${focusSkill} best practices to keep your frontend or backend modules maintainable at scale?`,
        topic: 'web',
      },
      {
        q: `Tell me about a time you resolved a difficult engineering trade-off while collaborating with cross-functional peers.`,
        topic: 'behavioral',
      },
      {
        q: `Explain ACID transactions and how database isolation levels balance data consistency against concurrent throughput.`,
        topic: 'dbms',
      },
      {
        q: `How would you design a distributed rate limiter and caching layer for a multi-tenant SaaS API?`,
        topic: 'system_design',
      },
      {
        q: `Describe how you evaluate model or algorithm complexity trade-offs when latency budgets tighten in production.`,
        topic: 'dsa',
      },
    ],
  };

  const pool = banks[params.mode];
  const selected = [];
  for (let i = 0; i < params.questionCount; i += 1) {
    let candidate = pool[i % pool.length]!;
    if (avoidSet.has(candidate.q.toLowerCase())) {
      candidate = {
        ...candidate,
        q: `${candidate.q.replace(/\?$/, '')} in a ${params.companyStyle} environment?`,
      };
    }
    selected.push({
      question: candidate.q,
      difficulty: params.difficulties[i] ?? 'medium',
      timeLimit: params.timings[i] ?? 90,
      topic: candidate.topic,
    });
  }

  return { questions: selected };
}

export function buildMockEvaluation(params: {
  question: string;
  answer: string;
  mode: InterviewMode;
  ragReferences: Array<{ title: string; keyPoints: string[] }>;
  codePassedCount?: number;
  codeTotalCount?: number;
}): LlmEvaluationOutput {
  // Defend against prompt injection & normalize demographic cues for bias parity
  const sanitized = normalizeForBiasInvariance(stripPromptInjections(params.answer));
  const lower = sanitized.toLowerCase();
  const words = sanitized.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const refTerms = new Set(
    params.ragReferences
      .flatMap((r) => [...r.title.split(/\W+/), ...r.keyPoints.join(' ').split(/\W+/)])
      .map((w) => w.toLowerCase())
      .filter((w) => w.length >= 4),
  );
  const qTerms = new Set(
    params.question
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length >= 4),
  );

  let overlapCount = 0;
  for (const term of new Set([...refTerms, ...qTerms])) {
    if (lower.includes(term)) overlapCount += 1;
  }

  const hasStructureMarkers =
    /\b(first|second|finally|situation|task|action|result|trade-off|because|therefore|for example)\b/i.test(
      sanitized,
    );
  const hasMetricsOrComplexity =
    /\b(o\(|ms|%|latency|throughput|index|cache|mutex|acid|ttl|scale)\b/i.test(sanitized);

  // Deterministic scoring anchored strictly on substance (0-10)
  let base = 2.0;
  if (wordCount >= 12) base += 1.2;
  if (wordCount >= 28) base += 1.4;
  if (wordCount >= 48) base += 1.0;
  base += Math.min(2.0, overlapCount * 0.35);
  if (hasStructureMarkers) base += 0.7;
  if (hasMetricsOrComplexity) base += 0.9;

  if (params.codeTotalCount && params.codeTotalCount > 0) {
    const passRatio = (params.codePassedCount ?? 0) / params.codeTotalCount;
    base = 3 + passRatio * 6 + (wordCount >= 15 ? 0.8 : 0);
  }

  const clamp = (v: number) => Math.max(1, Math.min(10, Math.round(v * 10) / 10));
  const correctness = clamp(base);
  const communication = clamp(wordCount >= 20 ? base + 0.3 : base - 0.5);
  const confidence = clamp(
    /\b(maybe|i guess|not sure|idk|probably)\b/i.test(lower) ? base - 1.2 : base + 0.2,
  );
  const relevance = clamp(overlapCount > 0 ? base + 0.4 : base - 0.8);
  const structure = clamp(hasStructureMarkers ? base + 0.7 : base - 0.4);
  const depth = clamp(hasMetricsOrComplexity ? base + 0.6 : base - 0.6);
  const conciseness = clamp(wordCount >= 15 && wordCount <= 180 ? base + 0.4 : base - 0.3);

  const missedPoints = params.ragReferences
    .flatMap((r) => r.keyPoints)
    .filter(
      (kp) =>
        !kp
          .toLowerCase()
          .split(/\W+/)
          .some((w) => w.length > 4 && lower.includes(w)),
    )
    .slice(0, 3);

  const idealOutline =
    params.ragReferences.length > 0
      ? `Cover: ${params.ragReferences
          .flatMap((r) => r.keyPoints)
          .slice(0, 3)
          .join('; ')}.`
      : 'Frame context clearly, justify core engineering trade-offs, and cite measurable outcomes.';

  const strengths: string[] = [];
  if (wordCount >= 25) strengths.push('Provided a substantive explanation with concrete context.');
  if (hasStructureMarkers)
    strengths.push('Used clear logical transitions to structure the response.');
  if (hasMetricsOrComplexity)
    strengths.push('Referenced concrete technical mechanisms or performance metrics.');
  if (strengths.length === 0) strengths.push('Attempted to address the prompt directly.');

  const improvements: string[] = [];
  if (wordCount < 25)
    improvements.push('Expand your explanation with a concrete production example or edge case.');
  if (!hasMetricsOrComplexity)
    improvements.push('Quantify complexity, latency, or business impact where possible.');
  if (missedPoints.length > 0) improvements.push(`Explicitly discuss: ${missedPoints[0]}.`);
  if (improvements.length === 0)
    improvements.push('Tighten opening summary sentence before diving into details.');

  const feedback =
    correctness >= 8
      ? 'Strong, well-grounded response covering core mechanics and practical trade-offs. Adding a brief quantitative benchmark would make it standout.'
      : correctness >= 5
        ? 'Solid foundational understanding with room to sharpen technical depth and explicit trade-offs. Connect your points directly to measurable production constraints.'
        : 'Brief or high-level response missing key technical specifics. Walk through the core mechanism step by step and illustrate it with one concrete scenario.';

  return {
    confidence,
    communication,
    correctness,
    relevance,
    structure,
    depth,
    conciseness,
    feedback,
    strengths,
    improvements,
    idealAnswerOutline: idealOutline,
    missedPoints,
    nextStepTip:
      improvements[0] ?? 'Practice summarizing the core trade-off in your first sentence.',
  };
}

export function buildMockFollowUp(params: { question: string; answer: string; score: number }) {
  const words = params.answer.trim().split(/\s+/).filter(Boolean).length;
  if (words < 8 || params.score >= 9) {
    return {
      shouldAskFollowUp: false,
      followUpQuestion: '',
      reason: words < 8 ? 'Answer too short for meaningful follow-up' : 'Already comprehensive',
    };
  }
  const hash = crypto.createHash('md5').update(params.question).digest()[0] ?? 0;
  const followUps = [
    'What specific edge case or failure mode would you test first in that approach?',
    'How would your design change if traffic suddenly grew tenfold overnight?',
    'Looking back, what measurable metric proved your decision worked best?',
  ];
  return {
    shouldAskFollowUp: true,
    followUpQuestion: followUps[hash % followUps.length]!,
    reason: 'Probe depth and production trade-offs',
  };
}

export function buildMockCoachReply(params: {
  questionContext: string;
  userMessage: string;
}): string {
  return `Looking at your interview context (${params.questionContext.slice(0, 120)}...), here is how to elevate your response to "${params.userMessage.slice(0, 80)}":\n\n1. Open with a 1-sentence thesis stating the exact approach or trade-off.\n2. Anchor the middle with concrete mechanisms (complexity, isolation level, or personal STAR actions).\n3. Close with a measurable outcome (e.g., latency drop, error reduction, or test coverage gain).`;
}

export function buildMockRewrite(params: {
  originalAnswer: string;
  tone: 'concise' | 'executive' | 'star';
  idealOutline: string;
}) {
  const base =
    params.originalAnswer.trim() ||
    'I designed and shipped a scalable service to solve this issue.';
  const prefix =
    params.tone === 'star'
      ? 'Situation & Task: We needed to eliminate a production bottleneck without downtime. Action: '
      : params.tone === 'executive'
        ? 'At a high level, I prioritized reliability and latency trade-offs: '
        : 'Core takeaway: ';

  return {
    rewrittenAnswer: `${prefix}${base} To reinforce key expectations (${params.idealOutline}), I validated edge cases with automated benchmarks and cut tail latency measurably.`,
    keyChanges: [
      `Reframed opening for ${params.tone.toUpperCase()} clarity`,
      'Aligned technical points with rubric reference expectations',
      'Added explicit validation and measurable impact closing',
    ],
  };
}

export function buildMockStudyPlan(targetRole: string, weakTopics: string[]) {
  const topics =
    weakTopics.length > 0
      ? weakTopics
      : ['Data Structures', 'Database Indexing', 'System Design Caching', 'STAR Storytelling'];
  return {
    summary: `Focused 7-day InterviewIQ Pro improvement plan for ${targetRole}, targeting ${topics.slice(0, 3).join(', ')}.`,
    days: Array.from({ length: 7 }, (_, i) => {
      const topic = topics[i % topics.length]!;
      return {
        day: i + 1,
        focusTopic: i === 6 ? 'Full Mock Simulation & Review' : topic,
        tasks: [
          `Review core trade-offs and key points for ${topic}`,
          'Record a 90-second timed answer keeping filler words under 2',
          'Compare your answer against the InterviewIQ ideal outline',
        ],
        practicePrompt: `Explain the biggest production trade-off when applying ${topic} in a ${targetRole} system.`,
      };
    }),
  };
}
