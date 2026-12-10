import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { WeatherIcon } from './weather-icon';

@Component({
  imports: [WeatherIcon],
  template: `<wa-weather-icon [code]="code()" [description]="description()" />`,
})
class Host {
  readonly code = signal<string | undefined>('10d');
  readonly description = signal<string | undefined>('light rain');
}

describe('WeatherIcon', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const icon = (fixture.nativeElement as HTMLElement).querySelector('wa-weather-icon')!;
    return { fixture, host: fixture.componentInstance, icon };
  }
  const glyphClasses = (icon: Element) =>
    [...icon.classList].filter((name) => name.startsWith('icon-'));

  it('shows the glyph for the code and names the condition', async () => {
    const { icon } = await render();
    expect([...icon.classList]).toEqual(expect.arrayContaining(['Weather-icon', 'icon']));
    expect(glyphClasses(icon)).toEqual(['icon-rainy']);
    expect(icon.getAttribute('role')).toBe('img');
    expect(icon.getAttribute('aria-label')).toBe('light rain');
    expect(icon.hasAttribute('aria-hidden')).toBe(false);
  });

  it('swaps the glyph when the code changes', async () => {
    const { fixture, host, icon } = await render();
    host.code.set('01n');
    await fixture.whenStable();
    expect(glyphClasses(icon)).toEqual(['icon-moon']);
    expect(icon.classList).toContain('Weather-icon');
  });

  it('shows no glyph for an unknown code', async () => {
    const { fixture, host, icon } = await render();
    host.code.set('99x');
    await fixture.whenStable();
    expect(glyphClasses(icon)).toEqual([]);
    expect(icon.classList).toContain('icon');
  });

  it('is hidden from screen readers without a description', async () => {
    const { fixture, host, icon } = await render();
    host.description.set(undefined);
    await fixture.whenStable();
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.hasAttribute('role')).toBe(false);
    expect(icon.hasAttribute('aria-label')).toBe(false);
  });
});
