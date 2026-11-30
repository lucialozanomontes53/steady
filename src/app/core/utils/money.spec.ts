import { centsToInput, parseEuroInput } from './money';

describe('money', () => {
  it('entiende importes escritos en formato español', () => {
    expect(parseEuroInput('12,50')).toBe(1250);
    expect(parseEuroInput('1.200')).toBe(120000);
    expect(parseEuroInput('1.200,99 €')).toBe(120099);
    expect(parseEuroInput('1200.5')).toBe(120050);
    expect(parseEuroInput('')).toBeNull();
    expect(parseEuroInput('abc')).toBeNull();
    expect(parseEuroInput('-5')).toBeNull();
  });

  it('convierte céntimos a texto editable', () => {
    expect(centsToInput(120050)).toBe('1200,50');
    expect(centsToInput(120000)).toBe('1200');
    expect(centsToInput(0)).toBe('');
  });
});
