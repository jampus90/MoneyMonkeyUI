// FE-3: tela "Contas e conexoes" (docs/specs/fe-3-contas-open-finance.md). Substitui o placeholder do FE-2,
// mantendo classe, seletor e caminho. Contrato: docs/api-contract.md, secoes "Open Finance" e "Bank Accounts"
// (inclusive os ajustes pos-implementacao: 200 com status AcaoNecessaria/Erro, 409 de outro provedor, 502 com
// conexao ja gravada, opcionais como null).

import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { OpenFinanceService } from '../../core/services/open-finance.service';
import { BankAccountService } from '../../core/services/bank-account.service';
import { OpenFinanceConnectAdapterResolver } from '../../core/open-finance/open-finance-connect-adapter.resolver';
import { PLUGGY_SDK_MISSING_MESSAGE } from '../../core/open-finance/pluggy-open-finance-connect.adapter';
import { FakeOpenFinanceConnectAdapter } from '../../core/open-finance/fake-open-finance-connect.adapter';
import { BankAccountResponseList } from '../../core/models/bank-account.model';
import {
  BankConnectionResponse,
  OpenFinanceStatusResponse,
  SyncResultResponse
} from '../../core/models/open-finance.model';
import { BankConnectionStatus, OpenFinanceProviderType } from '../../core/models/enums.model';
import { FakeConnectPanelComponent } from './fake-connect-panel/fake-connect-panel.component';
import { CategoryRulesComponent } from './category-rules/category-rules.component';
import { AccountBalancesComponent } from './account-balances/account-balances.component';
import { AccountsTabsComponent } from '../../shared/accounts-tabs/accounts-tabs.component';
import {
  CONNECTION_STATUS_CLASS,
  CONNECTION_STATUS_LABELS,
  formatSyncResult,
  needsAttention
} from './accounts-labels';

const MSG = {
  notConfigured: 'O Open Finance não está configurado nesta API.',
  providerDown: 'O provedor de Open Finance não respondeu. Tente novamente em instantes.',
  connectBadRequest: 'Não foi possível conectar este banco.',
  connectionError: 'Erro de conexão. Tente novamente.',
  pluggyMissing:
    'A conexão com a Pluggy está pré-preparada, mas o widget ainda não foi instalado neste app (pacote pluggy-connect-sdk). Veja MoneyMonkeyDocs/03-como-conectar-pluggy.md.',
  syncFailed: 'Não foi possível sincronizar com o banco. Tente novamente.',
  syncIncomplete: 'A sincronização não foi concluída. Veja o aviso desta conexão.',
  syncInProgress:
    'Atualizando… Já existe uma sincronização em andamento para esta conexão. Use “Sincronizar” de novo em instantes para ver o resultado.',
  connectionGone: 'Esta conexão não existe mais.',
  otherProvider: 'Esta conexão foi criada com outro provedor de Open Finance. Desconecte e conecte o banco novamente.',
  disconnectFailed: 'Não foi possível desconectar. Tente novamente.'
} as const;

/** Trecho da mensagem 409/400 da API para conexao criada com outro provedor (contrato, ajuste pos-implementacao). */
const OTHER_PROVIDER_API_HINT = 'outro provedor';

type MessageKind = 'status' | 'alert';

interface UiMessage {
  text: string;
  kind: MessageKind;
}

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    FakeConnectPanelComponent,
    AccountBalancesComponent,
    CategoryRulesComponent,
    AccountsTabsComponent
  ],
  templateUrl: './accounts.component.html',
  styleUrl: './accounts.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AccountsComponent implements OnInit {
  private readonly openFinanceService = inject(OpenFinanceService);
  private readonly bankAccountService = inject(BankAccountService);
  private readonly adapterResolver = inject(OpenFinanceConnectAdapterResolver);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  readonly fakeAdapter = inject(FakeOpenFinanceConnectAdapter);
  readonly OpenFinanceProviderType = OpenFinanceProviderType;
  readonly statusLabels = CONNECTION_STATUS_LABELS;
  readonly statusClass = CONNECTION_STATUS_CLASS;
  readonly needsAttention = needsAttention;

  // null = carregando (so na primeira carga ou depois de erro); recargas mantem os dados anteriores (D8).
  status: OpenFinanceStatusResponse | null = null;
  statusError = false;
  accounts: BankAccountResponseList | null = null;
  accountsError = false;
  connections: BankConnectionResponse[] | null = null;
  connectionsError = false;

  isConnecting = false;
  connectMessage: UiMessage | null = null;

  syncingIds = new Set<number>();
  cardMessages = new Map<number, UiMessage>();

  confirmingId: number | null = null;
  deleteTransactions = false;
  isDisconnecting = false;
  disconnectError: string | null = null;
  connectionsMessage: string | null = null;

  @ViewChild('connectButton')
  private connectButton?: ElementRef<HTMLButtonElement>;

  @ViewChild('connectionsTitle')
  private connectionsTitle?: ElementRef<HTMLElement>;

  // Foca "Cancelar" quando a confirmacao de desconexao aparece (criterio 29).
  @ViewChild('confirmCancel')
  set confirmCancel(button: ElementRef<HTMLButtonElement> | undefined) {
    button?.nativeElement.focus();
  }

  ngOnInit(): void {
    this.loadStatus();
    this.loadConnections();
    this.loadAccounts();
  }

  // --- Carregamento ---

  loadStatus(): void {
    this.statusError = false;
    this.openFinanceService.getStatus().subscribe({
      next: (status) => (this.status = status),
      error: () => {
        this.status = null;
        this.statusError = true;
      }
    });
  }

  loadConnections(): void {
    this.connectionsError = false;
    this.openFinanceService.getConnections().subscribe({
      next: (response) => (this.connections = response.bankConnectionResponses),
      error: () => {
        this.connections = null;
        this.connectionsError = true;
      }
    });
  }

  loadAccounts(): void {
    this.accountsError = false;
    this.bankAccountService.getAll().subscribe({
      next: (response) => (this.accounts = response),
      error: () => {
        this.accounts = null;
        this.accountsError = true;
      }
    });
  }

  /** D8: depois de qualquer acao que muda dados, recarrega status, conexoes e contas. */
  private reloadAfterChange(): void {
    this.loadStatus();
    this.loadConnections();
    this.loadAccounts();
  }

  // --- Conexoes: o que cada card oferece ---

  /** Sincronizar/Reconectar so com provedor habilitado e igual ao da conexao (contrato O2). */
  canUseProvider(connection: BankConnectionResponse): boolean {
    return !!this.status?.enabled && connection.provider === this.status.provider;
  }

  isFromOtherProvider(connection: BankConnectionResponse): boolean {
    return !!this.status?.enabled && connection.provider !== this.status.provider;
  }

  canReconnect(connection: BankConnectionResponse): boolean {
    return this.canUseProvider(connection) && connection.status === BankConnectionStatus.AcaoNecessaria;
  }

  accountNames(connection: BankConnectionResponse): string {
    return connection.accounts.length ? connection.accounts.map((a) => a.name).join(' · ') : 'Nenhuma conta';
  }

  // --- Conectar / Reconectar (criterios 12-16 e 28) ---

  connect(bankConnectionId?: number): void {
    if (this.isConnecting || this.fakeAdapter.isOpen()) return;

    this.clearMessages();
    this.isConnecting = true;
    // Sempre um token novo por abertura do widget (ConnectTokenResponse.expiresAt pode ser null).
    const request = bankConnectionId === undefined ? undefined : { bankConnectionId };
    this.openFinanceService.createConnectToken(request).subscribe({
      next: (token) => {
        this.isConnecting = false;
        const adapter = this.adapterResolver.for(token.provider);
        if (!adapter) {
          this.showConnectError(MSG.notConfigured);
          this.loadStatus();
          return;
        }
        adapter.open(token.accessToken).then(
          (result) => (result ? this.createConnection(result.itemId) : this.focusConnectButton()),
          (error: unknown) => this.onWidgetError(error)
        );
      },
      error: (err: HttpErrorResponse) => this.onConnectHttpError(err, false)
    });
  }

  private createConnection(itemId: string): void {
    this.isConnecting = true;
    this.openFinanceService.createConnection({ itemId }).subscribe({
      next: (connection) => {
        this.isConnecting = false;
        const text = needsAttention(connection.status)
          ? `${connection.institutionName} foi conectado, mas precisa de atenção. Veja os detalhes em Conexões.`
          : `${connection.institutionName} conectado.`;
        this.connectMessage = { text, kind: 'status' };
        this.reloadAfterChange();
        this.focusConnectButton();
      },
      error: (err: HttpErrorResponse) => this.onConnectHttpError(err, true)
    });
  }

  private onConnectHttpError(err: HttpErrorResponse, fromCreateConnection: boolean): void {
    this.isConnecting = false;
    switch (err.status) {
      case 409:
        this.showConnectError(MSG.notConfigured);
        this.loadStatus();
        break;
      case 502:
        this.showConnectError(MSG.providerDown);
        // Contrato O7: a conexao ja foi gravada (status Erro) quando a 1a sincronizacao falha.
        if (fromCreateConnection) this.reloadAfterChange();
        break;
      case 400:
        this.showConnectError(MSG.connectBadRequest);
        break;
      default:
        this.showConnectError(MSG.connectionError);
    }
    this.focusConnectButton();
  }

  private onWidgetError(error: unknown): void {
    const isPluggyStub = error instanceof Error && error.message === PLUGGY_SDK_MISSING_MESSAGE;
    this.showConnectError(isPluggyStub ? MSG.pluggyMissing : MSG.connectionError);
    this.focusConnectButton();
  }

  private showConnectError(text: string): void {
    this.connectMessage = { text, kind: 'alert' };
  }

  /** Renderiza antes de focar: o botao pode estar disabled ate a proxima deteccao de mudancas. */
  private focusConnectButton(): void {
    this.cdr.detectChanges();
    this.connectButton?.nativeElement.focus();
  }

  // --- Sincronizar (criterios 25-26) ---

  sync(connection: BankConnectionResponse): void {
    const id = connection.bankConnectionId;
    if (this.syncingIds.has(id)) return;

    this.clearMessages();
    this.syncingIds.add(id);
    this.openFinanceService.syncConnection(id).subscribe({
      next: (result) => {
        this.syncingIds.delete(id);
        this.cardMessages.set(id, { text: this.syncResultText(result), kind: 'status' });
        this.reloadAfterChange();
      },
      error: (err: HttpErrorResponse) => {
        this.syncingIds.delete(id);
        this.onSyncError(id, err);
      }
    });
  }

  /**
   * Contrato O3/O4: 200 nem sempre e sucesso; o detalhe vem no statusMessage recarregado.
   * BE-3: Atualizando = sync ja em andamento (nada rodou); a recarga unica de reloadAfterChange mostra o status.
   */
  private syncResultText(result: SyncResultResponse): string {
    if (result.status === BankConnectionStatus.Atualizando) return MSG.syncInProgress;
    return needsAttention(result.status) ? MSG.syncIncomplete : formatSyncResult(result);
  }

  private onSyncError(id: number, err: HttpErrorResponse): void {
    const alert = (text: string) => this.cardMessages.set(id, { text, kind: 'alert' });
    switch (err.status) {
      case 502:
        alert(MSG.syncFailed);
        this.loadConnections();
        break;
      case 404:
        alert(MSG.connectionGone);
        this.loadConnections();
        break;
      case 409:
        alert(this.isOtherProviderConflict(err) ? MSG.otherProvider : MSG.notConfigured);
        this.loadStatus();
        break;
      default:
        alert(MSG.connectionError);
    }
  }

  private isOtherProviderConflict(err: HttpErrorResponse): boolean {
    const message: unknown = err.error?.message;
    return typeof message === 'string' && message.includes(OTHER_PROVIDER_API_HINT);
  }

  /**
   * FE-5 (D6): iniciar qualquer acao que muda dados (Conectar, Reconectar, Sincronizar, Confirmar
   * desconexao) apaga todas as mensagens de retorno anteriores antes de a acao definir a sua.
   */
  private clearMessages(): void {
    this.connectMessage = null;
    this.connectionsMessage = null;
    this.cardMessages.clear();
  }

  // --- Desconectar (criterios 29-31) ---

  openDisconnect(connection: BankConnectionResponse): void {
    this.confirmingId = connection.bankConnectionId;
    this.deleteTransactions = false;
    this.disconnectError = null;
  }

  cancelDisconnect(): void {
    const id = this.confirmingId;
    this.confirmingId = null;
    this.disconnectError = null;
    this.cdr.detectChanges();
    this.host.nativeElement.querySelector<HTMLButtonElement>(`[data-disconnect-id="${id}"]`)?.focus();
  }

  /** FE-5 (D5): o painel de confirmacao some; o foco vai para o titulo da secao Conexoes. */
  private focusConnectionsTitle(): void {
    this.cdr.detectChanges();
    this.connectionsTitle?.nativeElement.focus();
  }

  onDeleteTransactionsChange(event: Event): void {
    this.deleteTransactions = (event.target as HTMLInputElement).checked;
  }

  confirmDisconnect(connection: BankConnectionResponse): void {
    if (this.isDisconnecting) return;

    this.clearMessages();
    this.isDisconnecting = true;
    this.disconnectError = null;
    const done = () => {
      this.isDisconnecting = false;
      this.confirmingId = null;
      this.connectionsMessage = `${connection.institutionName} foi desconectado.`;
      this.reloadAfterChange();
      this.focusConnectionsTitle();
    };
    this.openFinanceService.deleteConnection(connection.bankConnectionId, this.deleteTransactions).subscribe({
      next: done,
      error: (err: HttpErrorResponse) => {
        // 404: a conexao ja nao existe, mesmo resultado para o usuario (criterio 30).
        if (err.status === 404) {
          done();
          return;
        }
        this.isDisconnecting = false;
        this.disconnectError = MSG.disconnectFailed;
      }
    });
  }
}
