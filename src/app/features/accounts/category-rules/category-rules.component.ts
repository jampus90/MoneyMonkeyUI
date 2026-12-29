// FE-3, secao F: regras de categoria do Open Finance (GET/POST/DELETE /api/open-finance/category-rules).
// Formulario sob demanda em painel inline (padrao UX-11). Remover nao pede confirmacao (D5).

import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import { OpenFinanceService } from '../../../core/services/open-finance.service';
import { CategoryService } from '../../../core/services/category.service';
import { CategoryRuleRequest, CategoryRuleResponse } from '../../../core/models/open-finance.model';
import { CategoryResponse } from '../../../core/models/category.model';
import { TransactionType } from '../../../core/models/enums.model';

const MAX_LENGTH = 100;
const LOAD_ERROR_MESSAGE = 'Não foi possível carregar as regras.';
const SAVE_BAD_REQUEST_MESSAGE = 'Não foi possível salvar a regra. Verifique os dados informados.';
const CONNECTION_ERROR_MESSAGE = 'Erro de conexão. Tente novamente.';
const REMOVE_ERROR_MESSAGE = 'Não foi possível remover a regra.';
const CATEGORY_NOT_FOUND = 'Categoria não encontrada';

const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  [TransactionType.Entrada]: 'Entrada',
  [TransactionType.Saida]: 'Saída'
};

/** Pelo menos um de pattern/externalCategory com conteudo alem de espacos (criterio 37). */
function atLeastOneCriterion(group: AbstractControl): ValidationErrors | null {
  const { pattern, externalCategory } = group.value as { pattern: string; externalCategory: string };
  return pattern.trim() || externalCategory.trim() ? null : { noCriterion: true };
}

@Component({
  selector: 'app-category-rules',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './category-rules.component.html',
  styleUrl: './category-rules.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class CategoryRulesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly openFinanceService = inject(OpenFinanceService);
  private readonly categoryService = inject(CategoryService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  readonly maxLength = MAX_LENGTH;

  rules: CategoryRuleResponse[] | null = null;
  loadError: string | null = null;
  categories: CategoryResponse[] = [];

  isFormOpen = false;
  isSaving = false;
  saveError: string | null = null;

  removingIds = new Set<number>();
  removeErrors = new Map<number, string>();

  @ViewChild('newRuleButton', { static: true })
  private newRuleButton!: ElementRef<HTMLButtonElement>;

  // Foca "Descricao contem" quando o painel abre.
  @ViewChild('patternInput')
  set patternInput(input: ElementRef<HTMLInputElement> | undefined) {
    input?.nativeElement.focus();
  }

  readonly form = this.fb.group(
    {
      pattern: this.fb.nonNullable.control('', Validators.maxLength(MAX_LENGTH)),
      externalCategory: this.fb.nonNullable.control('', Validators.maxLength(MAX_LENGTH)),
      categoryId: this.fb.control<number | null>(null, Validators.required)
    },
    { validators: atLeastOneCriterion }
  );

  ngOnInit(): void {
    this.loadRules();
    // Falha silenciosa (padrao UX-2): textos usam o fallback e o select fica so com "Selecione".
    this.categoryService.getAll().subscribe({
      next: (response) => (this.categories = response.categoryResponses),
      error: () => (this.categories = [])
    });
  }

  loadRules(): void {
    this.loadError = null;
    this.rules = null;
    this.openFinanceService.getCategoryRules().subscribe({
      next: (response) => (this.rules = response.categoryRuleResponses),
      error: () => (this.loadError = LOAD_ERROR_MESSAGE)
    });
  }

  categoryOptionLabel(category: CategoryResponse): string {
    return `${category.name} (${TRANSACTION_TYPE_LABELS[category.type]})`;
  }

  ruleText(rule: CategoryRuleResponse): string {
    const categoryName = this.categories.find((c) => c.categoryId === rule.categoryId)?.name ?? CATEGORY_NOT_FOUND;
    const criteria: string[] = [];
    if (rule.pattern) criteria.push(`descrição contém “${rule.pattern}”`);
    if (rule.externalCategory) criteria.push(`categoria do banco é “${rule.externalCategory}”`);
    const text = criteria.join(' e ');
    return `${text.charAt(0).toUpperCase()}${text.slice(1)} → ${categoryName}`;
  }

  openForm(): void {
    this.isFormOpen = true;
  }

  closeForm(): void {
    this.isFormOpen = false;
    this.saveError = null;
    this.form.reset({ pattern: '', externalCategory: '', categoryId: null });
    this.newRuleButton.nativeElement.focus();
  }

  onSubmit(): void {
    this.saveError = null;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.isSaving) return;

    this.isSaving = true;
    this.openFinanceService.createCategoryRule(this.buildRequest()).subscribe({
      next: (created) => {
        this.isSaving = false;
        this.rules = [...(this.rules ?? []), created];
        this.closeForm();
      },
      error: (err: HttpErrorResponse) => {
        this.isSaving = false;
        this.saveError = err.status === 400 ? SAVE_BAD_REQUEST_MESSAGE : CONNECTION_ERROR_MESSAGE;
      }
    });
  }

  remove(rule: CategoryRuleResponse): void {
    const id = rule.categoryRuleId;
    if (this.removingIds.has(id)) return;
    this.removingIds.add(id);
    this.removeErrors.delete(id);

    const drop = () => {
      this.removingIds.delete(id);
      const current = this.rules ?? [];
      const index = current.findIndex((r) => r.categoryRuleId === id);
      const neighbor = current[index + 1] ?? current[index - 1];
      this.rules = current.filter((r) => r.categoryRuleId !== id);
      this.focusAfterRemoval(neighbor);
    };
    this.openFinanceService.deleteCategoryRule(id).subscribe({
      next: drop,
      error: (err: HttpErrorResponse) => {
        if (err.status === 404) {
          drop();
          return;
        }
        this.removingIds.delete(id);
        this.removeErrors.set(id, REMOVE_ERROR_MESSAGE);
        this.focusRemoveButton(id);
      }
    });
  }

  /**
   * FE-5 (D5): o <li> removido some com o botao focado. O foco vai para o "Remover" da regra
   * seguinte (calculada na lista antes da remocao), senao da anterior, senao para "+ Nova regra".
   */
  private focusAfterRemoval(neighbor: CategoryRuleResponse | undefined): void {
    if (neighbor) {
      this.focusRemoveButton(neighbor.categoryRuleId);
    } else {
      this.cdr.detectChanges();
      this.newRuleButton.nativeElement.focus();
    }
  }

  /** Renderiza antes de focar: o botao fica disabled enquanto a remocao esta em andamento. */
  private focusRemoveButton(id: number): void {
    this.cdr.detectChanges();
    this.host.nativeElement.querySelector<HTMLButtonElement>(`.rule__remove[data-rule-id="${id}"]`)?.focus();
  }

  /** Corpo exato do criterio 38: valores aparados e campos vazios omitidos (nem "" nem null). */
  private buildRequest(): CategoryRuleRequest {
    const raw = this.form.getRawValue();
    const pattern = raw.pattern.trim();
    const externalCategory = raw.externalCategory.trim();
    return {
      ...(pattern ? { pattern } : {}),
      ...(externalCategory ? { externalCategory } : {}),
      categoryId: raw.categoryId as number
    };
  }
}
