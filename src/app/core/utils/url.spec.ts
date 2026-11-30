import { normalizeUrl, urlLabel } from './url';

describe('normalizeUrl', () => {
  it('añade https si falta', () => {
    expect(normalizeUrl('amazon.es/dp/123')).toBe('https://amazon.es/dp/123');
  });

  it('acepta enlaces http y https tal cual', () => {
    expect(normalizeUrl(' https://www.zara.com/es/abrigo ')).toBe('https://www.zara.com/es/abrigo');
  });

  it('rechaza vacíos, texto suelto y esquemas peligrosos', () => {
    expect(normalizeUrl('')).toBeNull();
    expect(normalizeUrl('zapatillas')).toBeNull();
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
  });
});

describe('urlLabel', () => {
  it('muestra el dominio sin www', () => {
    expect(urlLabel('https://www.amazon.es/dp/123')).toBe('amazon.es');
  });
});
