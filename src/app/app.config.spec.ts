import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ViewportScroller } from '@angular/common';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, RouterOutlet } from '@angular/router';

import { appConfig } from './app.config';

// Raiz minima para o bootstrap: o RouterScroller so e ativado pelo listener de
// bootstrap do router (APP_BOOTSTRAP_LISTENER), que o TestBed nao dispara sozinho.
@Component({
  selector: 'app-scroll-test-root',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />'
})
class ScrollTestRootComponent {}

// FE-5 criterio 27 (QA-08, D8): toda navegacao abre a tela no topo.
describe('appConfig (FE-5 criterio 27)', () => {
  let host: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()]
    });
    host = document.createElement('app-scroll-test-root');
    document.body.appendChild(host);
  });

  afterEach(() => {
    TestBed.inject(ApplicationRef).components.forEach((ref) => ref.destroy());
    host.remove();
    localStorage.clear();
  });

  const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 50));

  it('navegar de /login para /login?x=1 rola o viewport para [0, 0]', async () => {
    TestBed.inject(ApplicationRef).bootstrap(ScrollTestRootComponent, host);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/login');
    await nextFrame();
    const spy = spyOn(TestBed.inject(ViewportScroller), 'scrollToPosition');

    await router.navigateByUrl('/login?x=1');
    await nextFrame();

    expect(spy).toHaveBeenCalled();
    expect(spy.calls.mostRecent().args[0]).toEqual([0, 0]);
  });
});
