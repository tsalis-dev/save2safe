import { evaluateCalculatorExpression } from './calculator';

describe('evaluateCalculatorExpression', () => {
  it('evaluates plain numbers and Indonesian thousand-dotted numbers', () => {
    expect(evaluateCalculatorExpression('125000')).toBe(125000);
    expect(evaluateCalculatorExpression('125.000')).toBe(125000);
    expect(evaluateCalculatorExpression('')).toBe(0);
  });

  it('evaluates addition and subtraction with operator precedence', () => {
    expect(evaluateCalculatorExpression('45.000 + 80.000')).toBe(125000);
    expect(evaluateCalculatorExpression('150000 - 25000 + 10000')).toBe(135000);
    expect(evaluateCalculatorExpression('100.000 − 35.000')).toBe(65000);
  });

  it('evaluates multiplication and division before addition and subtraction', () => {
    expect(evaluateCalculatorExpression('15.000 + 22.500 × 2')).toBe(60000);
    expect(evaluateCalculatorExpression('100000 ÷ 4')).toBe(25000);
    expect(evaluateCalculatorExpression('10000 / 3')).toBe(3333);
  });

  it('handles trailing operator gracefully during live keypad typing', () => {
    expect(evaluateCalculatorExpression('45.000 + ')).toBe(45000);
    expect(evaluateCalculatorExpression('45.000 + 80.000 ×')).toBe(125000);
  });

  it('throws on division by zero or invalid characters', () => {
    expect(() => evaluateCalculatorExpression('50000 / 0')).toThrow();
    expect(() => evaluateCalculatorExpression('alert(1)')).toThrow();
  });
});
