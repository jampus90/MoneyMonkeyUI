// FE-3 (D2): painel inline do provider Fake (sem modal/overlay). Renderiza enquanto o adapter Fake
// tem um pedido aberto e devolve a escolha via choose()/cancel().

import { ChangeDetectionStrategy, Component, ElementRef, ViewChild, inject } from '@angular/core';

import { FakeOpenFinanceConnectAdapter } from '../../../core/open-finance/fake-open-finance-connect.adapter';

@Component({
  selector: 'app-fake-connect-panel',
  standalone: true,
  templateUrl: './fake-connect-panel.component.html',
  styleUrl: './fake-connect-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class FakeConnectPanelComponent {
  readonly adapter = inject(FakeOpenFinanceConnectAdapter);

  // Foca o primeiro banco quando o painel passa a existir (criterio 12).
  @ViewChild('firstBank')
  set firstBank(button: ElementRef<HTMLButtonElement> | undefined) {
    button?.nativeElement.focus();
  }
}
