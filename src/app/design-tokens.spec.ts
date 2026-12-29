// FE-5 criterio 1 (QA-01, QA-03): tokens de contraste definidos em src/styles.scss.
describe('design tokens (FE-5 criterio 1)', () => {
  const token = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  it('--mm-color-text-muted e #6b6458 (>= 4,5:1 sobre bg, input-bg, surface e fundos suaves)', () => {
    expect(token('--mm-color-text-muted')).toBe('#6b6458');
  });

  it('--mm-color-accent-text e #765f22 (texto na cor de destaque)', () => {
    expect(token('--mm-color-accent-text')).toBe('#765f22');
  });

  it('--mm-color-accent continua #a6883a (D2)', () => {
    expect(token('--mm-color-accent')).toBe('#a6883a');
  });
});
