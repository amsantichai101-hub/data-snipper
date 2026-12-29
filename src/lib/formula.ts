import { CellData, NumberFormat } from "@/types/datasnipper";

export function colIndexToLetter(index: number): string {
  let result = "";
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColIndex(letters: string): number {
  const upper = letters.toUpperCase();
  let result = 0;
  for (let i = 0; i < upper.length; i++) {
    result = result * 26 + (upper.charCodeAt(i) - 64);
  }
  return result - 1;
}

export function makeCellKey(col: number, row: number): string {
  return `${colIndexToLetter(col)}${row + 1}`;
}

export function parseCellKey(key: string): { col: number; row: number } | null {
  const match = /^([A-Za-z]+)(\d+)$/.exec(key.trim());
  if (!match) return null;
  const col = letterToColIndex(match[1]);
  const row = parseInt(match[2], 10) - 1;
  if (col < 0 || row < 0) return null;
  return { col, row };
}

export function expandRange(rangeStr: string): string[] {
  const parts = rangeStr.split(":");
  if (parts.length !== 2) {
    const single = parseCellKey(rangeStr);
    return single ? [makeCellKey(single.col, single.row)] : [];
  }
  const start = parseCellKey(parts[0]);
  const end = parseCellKey(parts[1]);
  if (!start || !end) return [];

  const minRow = Math.min(start.row, end.row);
  const maxRow = Math.max(start.row, end.row);
  const minCol = Math.min(start.col, end.col);
  const maxCol = Math.max(start.col, end.col);

  const keys: string[] = [];
  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      keys.push(makeCellKey(c, r));
    }
  }
  return keys;
}

export function parseLocaleNumber(input: string): number | null {
  if (!input) return null;
  let cleaned = input.trim();
  if (!cleaned) return null;

  let isNegative = false;
  if (/^\(.*\)$/.test(cleaned)) {
    isNegative = true;
    cleaned = cleaned.slice(1, -1).trim();
  }

  let isPercent = false;
  if (cleaned.endsWith("%")) {
    isPercent = true;
    cleaned = cleaned.slice(0, -1).trim();
  }

  // Strip currency codes/symbols (THB, USD, EUR, ฿, $, €, £, ¥) and spaces
  cleaned = cleaned.replace(/^(?:THB|USD|EUR|GBP|JPY|บาท|[฿$€£¥])\s*/i, "");
  cleaned = cleaned.replace(/\s*(?:THB|USD|EUR|GBP|JPY|บาท|[฿$€£¥])$/i, "");
  cleaned = cleaned.replace(/,/g, "").replace(/\s+/g, "");

  if (!/^[-+]?(\d+(\.\d+)?|\.\d+)$/.test(cleaned)) {
    return null;
  }

  let val = Number(cleaned);
  if (Number.isNaN(val) || !Number.isFinite(val)) return null;
  if (isNegative) val = -Math.abs(val);
  if (isPercent) val = val / 100;
  return val;
}

export interface EvaluatedCell {
  value: string | number;
  numericValue: number | null;
  error?: string;
}

function splitTopLevelArgs(argStr: string): string[] {
  const args: string[] = [];
  let current = "";
  let depth = 0;
  let inQuotes = false;

  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (ch === '"' && argStr[i - 1] !== "\\") {
      inQuotes = !inQuotes;
      current += ch;
    } else if (!inQuotes && ch === "(") {
      depth++;
      current += ch;
    } else if (!inQuotes && ch === ")") {
      depth--;
      current += ch;
    } else if (!inQuotes && depth === 0 && ch === ",") {
      args.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) {
    args.push(current.trim());
  }
  return args;
}

function evalSafeArithmetic(expr: string): number {
  const trimmed = expr.trim();
  if (!trimmed) return 0;
  // Whitelist only numbers, operators, parentheses, whitespace, and decimals
  if (!/^[0-9+\-*/().\s]+$/.test(trimmed)) {
    throw new Error("#ERROR!");
  }
  // Safe recursive-descent arithmetic evaluator (no eval/Function)
  let pos = 0;
  const s = trimmed;

  const skipWs = () => {
    while (pos < s.length && /\s/.test(s[pos])) pos++;
  };

  const parseExpression = (): number => {
    let left = parseTerm();
    skipWs();
    while (pos < s.length && (s[pos] === "+" || s[pos] === "-")) {
      const op = s[pos++];
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
      skipWs();
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseUnary();
    skipWs();
    while (pos < s.length && (s[pos] === "*" || s[pos] === "/")) {
      const op = s[pos++];
      const right = parseUnary();
      if (op === "/") {
        if (right === 0) throw new Error("#DIV/0!");
        left = left / right;
      } else {
        left = left * right;
      }
      skipWs();
    }
    return left;
  };

  const parseUnary = (): number => {
    skipWs();
    if (s[pos] === "+") {
      pos++;
      return parseUnary();
    }
    if (s[pos] === "-") {
      pos++;
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    skipWs();
    if (s[pos] === "(") {
      pos++;
      const val = parseExpression();
      skipWs();
      if (s[pos] !== ")") throw new Error("#ERROR!");
      pos++;
      return val;
    }
    const start = pos;
    while (pos < s.length && /[0-9.]/.test(s[pos])) pos++;
    if (start === pos) throw new Error("#ERROR!");
    const num = Number(s.slice(start, pos));
    if (Number.isNaN(num)) throw new Error("#ERROR!");
    return num;
  };

  const result = parseExpression();
  skipWs();
  if (pos !== s.length) throw new Error("#ERROR!");
  return result;
}

function evalFormulaExpression(
  expr: string,
  cells: Record<string, CellData>,
  visited: Set<string>
): string | number {
  const trimmed = expr.trim();

  // String literal
  if (/^"([^"]*)"$/.test(trimmed)) {
    return trimmed.slice(1, -1);
  }

  // IF(condition, trueVal, falseVal)
  const ifMatch = /^IF\((.*)\)$/i.exec(trimmed);
  if (ifMatch) {
    const args = splitTopLevelArgs(ifMatch[1]);
    if (args.length < 2) throw new Error("#ERROR!");
    const condExpr = args[0];
    const condOpMatch = /^(.*?)(<=|>=|<>|!=|=|<|>)(.*)$/.exec(condExpr);
    let condResult = false;
    if (condOpMatch) {
      const lhs = evalFormulaExpression(condOpMatch[1], cells, visited);
      const op = condOpMatch[2];
      const rhs = evalFormulaExpression(condOpMatch[3], cells, visited);
      const lhsNum = typeof lhs === "number" ? lhs : parseLocaleNumber(String(lhs));
      const rhsNum = typeof rhs === "number" ? rhs : parseLocaleNumber(String(rhs));

      if (lhsNum !== null && rhsNum !== null) {
        const diff = Math.abs(lhsNum - rhsNum);
        switch (op) {
          case "=":
            condResult = diff < 1e-6;
            break;
          case "<>":
          case "!=":
            condResult = diff >= 1e-6;
            break;
          case ">":
            condResult = lhsNum > rhsNum;
            break;
          case "<":
            condResult = lhsNum < rhsNum;
            break;
          case ">=":
            condResult = lhsNum >= rhsNum - 1e-6;
            break;
          case "<=":
            condResult = lhsNum <= rhsNum + 1e-6;
            break;
        }
      } else {
        const lStr = String(lhs).trim().toLowerCase();
        const rStr = String(rhs).trim().toLowerCase();
        condResult = op === "=" ? lStr === rStr : op === "<>" || op === "!=" ? lStr !== rStr : false;
      }
    } else {
      const val = evalFormulaExpression(condExpr, cells, visited);
      condResult = Boolean(val) && val !== "FALSE" && val !== 0;
    }

    const branch = condResult ? args[1] : args[2] ?? '""';
    return evalFormulaExpression(branch, cells, visited);
  }

  // Replace aggregate / math functions: SUM, AVERAGE, COUNT, MIN, MAX, ABS, ROUND
  const resolveFunc = (input: string): string => {
    let out = input;
    const funcRegex = /\b(SUM|AVERAGE|AVG|COUNT|MIN|MAX|ABS|ROUND)\(([^()]*)\)/gi;
    let safety = 0;
    while (funcRegex.test(out) && safety < 20) {
      safety++;
      out = out.replace(funcRegex, (_full, rawName: string, rawArgs: string) => {
        const fn = rawName.toUpperCase();
        const argParts = splitTopLevelArgs(rawArgs);
        const nums: number[] = [];

        for (const part of argParts) {
          if (/^[A-Za-z]+\d+:[A-Za-z]+\d+$/.test(part)) {
            for (const key of expandRange(part)) {
              const ev = evaluateCell(key, cells, new Set(visited));
              if (ev.error) throw new Error(ev.error);
              if (ev.numericValue !== null) nums.push(ev.numericValue);
            }
          } else {
            const ev = evalFormulaExpression(part, cells, visited);
            const n = typeof ev === "number" ? ev : parseLocaleNumber(String(ev));
            if (n !== null) nums.push(n);
          }
        }

        if (fn === "SUM") {
          return String(nums.reduce((a, b) => a + b, 0));
        }
        if (fn === "AVERAGE" || fn === "AVG") {
          return nums.length === 0 ? "0" : String(nums.reduce((a, b) => a + b, 0) / nums.length);
        }
        if (fn === "COUNT") {
          return String(nums.length);
        }
        if (fn === "MIN") {
          return nums.length === 0 ? "0" : String(Math.min(...nums));
        }
        if (fn === "MAX") {
          return nums.length === 0 ? "0" : String(Math.max(...nums));
        }
        if (fn === "ABS") {
          return String(Math.abs(nums[0] ?? 0));
        }
        if (fn === "ROUND") {
          const val = nums[0] ?? 0;
          const digits = nums[1] ?? 0;
          const factor = Math.pow(10, digits);
          return String(Math.round(val * factor) / factor);
        }
        return "0";
      });
    }
    return out;
  };

  let substituted = resolveFunc(trimmed);

  // Direct single cell reference that may hold a string
  if (/^[A-Za-z]+\d+$/.test(substituted)) {
    const ev = evaluateCell(substituted.toUpperCase(), cells, new Set(visited));
    if (ev.error) throw new Error(ev.error);
    return ev.value;
  }

  // Replace cell references inside arithmetic expressions
  substituted = substituted.replace(/\b([A-Za-z]+\d+)\b/g, (match) => {
    const ev = evaluateCell(match.toUpperCase(), cells, new Set(visited));
    if (ev.error) throw new Error(ev.error);
    return String(ev.numericValue ?? 0);
  });

  const val = evalSafeArithmetic(substituted);
  return Math.round(val * 1e9) / 1e9;
}

export function evaluateCell(
  cellKey: string,
  cells: Record<string, CellData>,
  visited: Set<string> = new Set()
): EvaluatedCell {
  const upperKey = cellKey.toUpperCase();
  const cell = cells[upperKey];
  if (!cell || cell.raw === "") {
    return { value: "", numericValue: null };
  }

  const raw = cell.raw.trim();
  if (!raw.startsWith("=")) {
    const num = parseLocaleNumber(raw);
    return {
      value: num !== null && /^[-+]?[\d,]+(\.\d+)?%?$/.test(raw.replace(/[฿$€£¥\s]/g, "")) ? num : cell.raw,
      numericValue: num,
    };
  }

  if (visited.has(upperKey)) {
    return { value: "#CIRC!", numericValue: null, error: "#CIRC!" };
  }
  visited.add(upperKey);

  try {
    const result = evalFormulaExpression(raw.slice(1), cells, visited);
    if (typeof result === "number") {
      return { value: result, numericValue: result };
    }
    return { value: result, numericValue: parseLocaleNumber(result) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "#ERROR!";
    const code = msg.startsWith("#") ? msg : "#ERROR!";
    return { value: code, numericValue: null, error: code };
  }
}

export function formatCellValue(
  evaluated: EvaluatedCell,
  numFmt: NumberFormat = "general"
): string {
  if (evaluated.error) return evaluated.error;
  if (evaluated.value === "") return "";

  if (typeof evaluated.value === "number") {
    if (numFmt === "currency") {
      return evaluated.value.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }
    if (numFmt === "percent") {
      return `${(evaluated.value * 100).toFixed(1)}%`;
    }
    if (numFmt === "integer") {
      return Math.round(evaluated.value).toLocaleString("en-US");
    }
    // General number formatting: keep decimals if present
    if (Number.isInteger(evaluated.value)) {
      return evaluated.value.toLocaleString("en-US");
    }
    return evaluated.value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  return String(evaluated.value);
}
