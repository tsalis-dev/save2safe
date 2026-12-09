type Operator = '+' | '-' | '*' | '/';

type Token =
  | { kind: 'number'; value: number }
  | { kind: 'op'; value: Operator };

/**
 * Evaluates a safe arithmetic expression from the in-app calculator keypad
 * (supports +, -, −, *, ×, /, ÷ and Indonesian thousand dot separators)
 * and returns a rounded integer Rupiah value.
 */
export function evaluateCalculatorExpression(rawExpression: string): number {
  const trimmed = rawExpression.trim();
  if (!trimmed) {
    return 0;
  }

  const normalized = trimmed
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\./g, '')
    .replace(/\s+/g, '');

  if (!/^[\d+\-*/]+$/.test(normalized)) {
    throw new Error(`Ekspresi kalkulator tidak valid: "${rawExpression}"`);
  }

  // Strip trailing operators during live keypad typing (e.g. "45000 + ")
  const cleaned = normalized.replace(/[+\-*/]+$/, '');
  if (!cleaned) {
    return 0;
  }

  const tokens = tokenize(cleaned);
  let pos = 0;

  function parseExpression(): number {
    let left = parseTerm();
    while (pos < tokens.length) {
      const token = tokens[pos];
      if (token.kind === 'op' && (token.value === '+' || token.value === '-')) {
        pos++;
        const right = parseTerm();
        left = token.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (pos < tokens.length) {
      const token = tokens[pos];
      if (token.kind === 'op' && (token.value === '*' || token.value === '/')) {
        pos++;
        const right = parseFactor();
        if (token.value === '/') {
          if (right === 0) {
            throw new Error('Tidak dapat membagi dengan nol');
          }
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parseFactor(): number {
    const token = tokens[pos];
    if (!token) {
      throw new Error('Ekspresi tidak lengkap');
    }
    if (token.kind === 'op' && token.value === '-') {
      pos++;
      return -parseFactor();
    }
    if (token.kind === 'number') {
      pos++;
      return token.value;
    }
    throw new Error(`Token tidak terduga: ${token.value}`);
  }

  const result = parseExpression();
  if (!Number.isFinite(result)) {
    throw new Error('Hasil kalkulasi tidak valid');
  }
  return Math.round(result);
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (ch >= '0' && ch <= '9') {
      let numStr = '';
      while (i < expr.length && expr[i] >= '0' && expr[i] <= '9') {
        numStr += expr[i];
        i++;
      }
      tokens.push({ kind: 'number', value: Number.parseInt(numStr, 10) });
    } else if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ kind: 'op', value: ch });
      i++;
    } else {
      throw new Error(`Karakter tidak dikenali: ${ch}`);
    }
  }

  return tokens;
}
