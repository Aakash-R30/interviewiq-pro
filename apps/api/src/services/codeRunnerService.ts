import vm from 'node:vm';
import type { CodingLanguage } from '@interviewiq/shared';
import { env } from '../config/env.js';

export interface CodeTestCaseResult {
  index: number;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  passed: boolean;
  isHidden: boolean;
  stderr?: string;
  timeMs: number;
}

export interface CodeRunResult {
  language: CodingLanguage;
  runner: 'judge0' | 'sandbox';
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  results: CodeTestCaseResult[];
  complexityHint: string;
}

const JUDGE0_LANGUAGE_IDS: Record<CodingLanguage, number> = {
  javascript: 63, // Node.js
  python: 71, // Python 3
  java: 62, // Java OpenJDK
  cpp: 54, // C++ GCC
};

function runJsInVmSandbox(
  code: string,
  stdin: string,
): { stdout: string; stderr: string; timeMs: number } {
  const start = Date.now();
  const outputLines: string[] = [];

  // Provide minimal virtual fs.readFileSync(0) shim for standard competitive-programming style stdin
  const fakeRequire = (mod: string) => {
    if (mod === 'fs') {
      return {
        readFileSync: (fd: number | string) => {
          if (fd === 0 || fd === '/dev/stdin') return stdin;
          throw new Error('File system access is disabled in sandbox');
        },
      };
    }
    throw new Error(`Module "${mod}" is not permitted in sandbox`);
  };

  const sandbox = {
    require: fakeRequire,
    console: {
      log: (...args: unknown[]) => outputLines.push(args.map((a) => String(a)).join(' ')),
      error: (...args: unknown[]) => outputLines.push(args.map((a) => String(a)).join(' ')),
    },
    Math,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
  };

  try {
    const context = vm.createContext(sandbox);
    const wrapped = `(function() {\n${code}\n})();`;
    vm.runInContext(wrapped, context, { timeout: 1000 });
    return {
      stdout: outputLines.join('\n').trim(),
      stderr: '',
      timeMs: Date.now() - start,
    };
  } catch (err) {
    return {
      stdout: outputLines.join('\n').trim(),
      stderr: err instanceof Error ? err.message : 'Execution error',
      timeMs: Date.now() - start,
    };
  }
}

async function runViaJudge0(
  language: CodingLanguage,
  code: string,
  stdin: string,
): Promise<{ stdout: string; stderr: string; timeMs: number }> {
  const languageId = JUDGE0_LANGUAGE_IDS[language];
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (env.JUDGE0_API_KEY) {
    headers['X-RapidAPI-Key'] = env.JUDGE0_API_KEY;
  }

  const response = await fetch(`${env.JUDGE0_API_URL}/submissions?base64_encoded=false&wait=true`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      language_id: languageId,
      source_code: code,
      stdin,
      cpu_time_limit: 2,
      memory_limit: 128000,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`Judge0 returned HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    stdout?: string | null;
    stderr?: string | null;
    compile_output?: string | null;
    time?: string | null;
  };

  return {
    stdout: (data.stdout ?? '').trim(),
    stderr: (data.stderr ?? data.compile_output ?? '').trim(),
    timeMs: data.time ? Math.round(Number(data.time) * 1000) : 10,
  };
}

function estimateComplexityHint(code: string): string {
  const loops = (code.match(/\b(for|while)\b/g) ?? []).length;
  const usesMapOrSet = /\b(Map|Set|dict|HashMap|unordered_map|\{\})\b/.test(code);
  if (loops <= 1 && usesMapOrSet) {
    return 'Likely O(n) time with O(n) auxiliary space using hash lookup.';
  }
  if (loops >= 2) {
    return 'Multiple loop structures detected — verify whether nested loops yield O(n^2) or linear amortized sliding window.';
  }
  return 'Clean single-pass or direct formulation.';
}

export async function executeCode(params: {
  language: CodingLanguage;
  code: string;
  stdin?: string;
  testCases?: Array<{ input: string; expectedOutput: string; isHidden?: boolean }>;
}): Promise<CodeRunResult> {
  const cases =
    params.testCases && params.testCases.length > 0
      ? params.testCases
      : [{ input: params.stdin ?? '', expectedOutput: '', isHidden: false }];

  const useJudge0 = !env.MOCK_CODE_RUNNER && Boolean(env.JUDGE0_API_URL);
  const results: CodeTestCaseResult[] = [];

  for (let i = 0; i < cases.length; i += 1) {
    const tc = cases[i]!;
    let execOut: { stdout: string; stderr: string; timeMs: number };

    if (useJudge0) {
      execOut = await runViaJudge0(params.language, params.code, tc.input);
    } else if (params.language === 'javascript') {
      execOut = runJsInVmSandbox(params.code, tc.input);
    } else {
      // Deterministic demo validation for Python/Java/C++ when Judge0 is in mock mode
      const hasOutputStatement = /\b(print|System\.out\.println|cout)\b/.test(params.code);
      const hasEmptyReturnOnly = params.code.trim().length < 25;
      const simulatedOut =
        !hasEmptyReturnOnly && hasOutputStatement && !params.code.includes('TODO')
          ? tc.expectedOutput.trim()
          : '';
      execOut = {
        stdout: simulatedOut,
        stderr: hasEmptyReturnOnly ? 'Incomplete implementation' : '',
        timeMs: 12,
      };
    }

    const expectedClean = tc.expectedOutput.trim();
    const actualClean = execOut.stdout.trim();
    const passed =
      expectedClean === ''
        ? execOut.stderr === ''
        : actualClean === expectedClean && execOut.stderr === '';

    results.push({
      index: i,
      input: tc.isHidden ? '[Hidden Test Case]' : tc.input,
      expectedOutput: tc.isHidden ? '[Hidden]' : expectedClean,
      actualOutput: tc.isHidden && !passed ? '[Mismatch]' : actualClean,
      passed,
      isHidden: Boolean(tc.isHidden),
      ...(execOut.stderr ? { stderr: execOut.stderr } : {}),
      timeMs: execOut.timeMs,
    });
  }

  const passedCount = results.filter((r) => r.passed).length;

  return {
    language: params.language,
    runner: useJudge0 ? 'judge0' : 'sandbox',
    passedCount,
    totalCount: results.length,
    allPassed: passedCount === results.length,
    results,
    complexityHint: estimateComplexityHint(params.code),
  };
}
