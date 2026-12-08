import { FocusMonitor } from '@angular/cdk/a11y';
import {
  type AfterViewInit,
  Directive,
  ElementRef,
  forwardRef,
  inject,
  Input,
  NgZone,
  type OutputRef,
} from '@angular/core';
import { outputFromObservable } from '@angular/core/rxjs-interop';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import {
  booleanAttribute,
  internalOutputFromObservable,
  SbbControlValueAccessorMixin,
} from '@sbb-esta/lyne-angular/core';
import type { SbbDialogElement } from '@sbb-esta/lyne-elements/dialog.pure.js';
import {
  SbbToggleSlideElement,
  type SbbToggleSlideValidateEvent,
} from '@sbb-esta/lyne-elements/toggle-slide.pure.js';
import { fromEvent, NEVER } from 'rxjs';

/**
 * Toggle checkbox that needs to be slided in order to confirm activation or deactivation.
 *
 * @slot  - Use the unnamed slot to place `sbb-toggle-slide-unchecked-label` and `sbb-toggle-slide-checked-label` elements.
 */
@Directive({
  selector: 'sbb-toggle-slide',
  exportAs: 'sbbToggleSlide',
  host: {
    '(change)': 'this.onChangeFn(this.checked)',
  },
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SbbToggleSlide),
      multi: true,
    },
  ],
})
export class SbbToggleSlide<T = string>
  extends SbbControlValueAccessorMixin(class {})
  implements AfterViewInit
{
  static {
    SbbToggleSlideElement.define();
  }

  #element: ElementRef<SbbToggleSlideElement<T>> = inject(ElementRef<SbbToggleSlideElement<T>>);
  #ngZone: NgZone = inject(NgZone);
  #focusMonitor = inject(FocusMonitor);

  /**
   * Value of the form element.
   */
  @Input()
  public set value(value: T | null) {
    this.#ngZone.runOutsideAngular(() => (this.#element.nativeElement.value = value));
  }
  public get value(): T | null {
    return this.#element.nativeElement.value;
  }

  /**
   * Size variant, either s (lean theme default), m (standard theme default) or l.
   */
  @Input()
  public set size(value: 's' | 'm' | 'l' | null) {
    this.#ngZone.runOutsideAngular(() => (this.#element.nativeElement.size = value));
  }
  public get size(): 's' | 'm' | 'l' | null {
    return this.#element.nativeElement.size;
  }

  /**
   * Optional dialog that is opened when the user tries to change the checked state by keyboard or screen reader.
   * In order to activate the state, the dialog should contain a confirmation button that closes
   * the dialog with a positive result (true boolean or 'true' string).
   *
   * The dialog is strongly recommended for important scenarios, e.g. safety relevant.
   *
   * For attribute usage, provide an id reference.
   */
  @Input()
  public set confirmationDialog(value: string | SbbDialogElement | null) {
    this.#ngZone.runOutsideAngular(
      () => (this.#element.nativeElement.confirmationDialog = value as SbbDialogElement | null),
    );
  }
  public get confirmationDialog(): SbbDialogElement | null {
    return this.#element.nativeElement.confirmationDialog;
  }

  /**
   * Whether the checkbox is checked.
   */
  @Input({ transform: booleanAttribute })
  public set checked(value: boolean) {
    this.#ngZone.runOutsideAngular(() => (this.#element.nativeElement.checked = value));
  }
  public get checked(): boolean {
    return this.#element.nativeElement.checked;
  }

  /**
   * Whether the component is disabled.
   */
  @Input({ transform: booleanAttribute })
  public set disabled(value: boolean) {
    this.#ngZone.runOutsideAngular(() => (this.#element.nativeElement.disabled = value));
  }
  public get disabled(): boolean {
    return this.#element.nativeElement.disabled;
  }

  /**
   * Whether the component is required.
   */
  @Input({ transform: booleanAttribute })
  public set required(value: boolean) {
    this.#ngZone.runOutsideAngular(() => (this.#element.nativeElement.required = value));
  }
  public get required(): boolean {
    return this.#element.nativeElement.required;
  }

  /**
   * Name of the form element. Will be read from name attribute.
   */
  @Input()
  public set name(value: string) {
    this.#ngZone.runOutsideAngular(() => (this.#element.nativeElement.name = value));
  }
  public get name(): string {
    return this.#element.nativeElement.name;
  }

  /**
   * Whether the component is readonly.
   */
  @Input({ transform: booleanAttribute })
  public set readOnly(value: boolean) {
    this.#ngZone.runOutsideAngular(() => (this.#element.nativeElement.readOnly = value));
  }
  public get readOnly(): boolean {
    return this.#element.nativeElement.readOnly;
  }

  protected _validateOutput: OutputRef<SbbToggleSlideValidateEvent> =
    outputFromObservable<SbbToggleSlideValidateEvent>(NEVER, { alias: 'validate' });
  /**
   * An event that is dispatched when the user is about to change the checked state. The event is cancelable, so the consumer can prevent the state change by calling `preventDefault()`. For asynchronous validation, the consumer can call `preventDefaultConditionally()` with a promise that resolves to a boolean.
   */
  public validateOutput: OutputRef<SbbToggleSlideValidateEvent> = internalOutputFromObservable(
    fromEvent<SbbToggleSlideValidateEvent>(this.#element.nativeElement, 'validate'),
  );

  /**
   * Form type of element.
   */
  public get type(): string {
    return this.#element.nativeElement.type;
  }

  /**
   * Returns the form owner of this element.
   */
  public get form(): HTMLFormElement | null {
    return this.#element.nativeElement.form;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override writeValue(value: any): void {
    this.checked = !!value;
  }

  ngAfterViewInit() {
    this.#focusMonitor.monitor(this.#element, true).subscribe((focusOrigin) => {
      if (!focusOrigin) {
        // When a focused element becomes disabled, the browser *immediately* fires a blur event.
        // Angular does not expect events to be raised during change detection, so any state change
        // (such as a form control's 'ng-touched') will cause a changed-after-checked error.
        // See https://github.com/angular/angular/issues/17793. To work around this, we defer
        // telling the form control it has been touched until the next tick.
        Promise.resolve().then(() => {
          this.onTouchedFn();
        });
      }
    });
  }

  /**
   * Returns the ValidityState object for this element.
   */
  public get validity(): ValidityState {
    return this.#element.nativeElement.validity;
  }

  /**
   * Returns the current error message, if available, which corresponds
   * to the current validation state.
   * Please note that only one message is returned at a time (e.g. if
   * multiple validity states are invalid, only the chronologically first one
   * is returned until it is fixed, at which point the next message might be
   * returned, if it is still applicable). Also, a custom validity message
   * (see below) has precedence over native validation messages.
   */
  public get validationMessage(): string {
    return this.#element.nativeElement.validationMessage;
  }

  /**
   * Returns true if this element will be validated
   * when the form is submitted; false otherwise.
   */
  public get willValidate(): boolean {
    return this.#element.nativeElement.willValidate;
  }
  /**
   * Returns true if this element has no validity problems; false otherwise.
   * Fires an invalid event at the element in the latter case.
   */
  public checkValidity(): boolean {
    return this.#element.nativeElement.checkValidity();
  }
  /**
   * Returns true if this element has no validity problems; otherwise,
   * returns false, fires an invalid event at the element,
   * and (if the event isn't canceled) reports the problem to the user.
   */
  public reportValidity(): boolean {
    return this.#element.nativeElement.reportValidity();
  }
  /**
   * Sets the custom validity message for this element. Use the empty string
   * to indicate that the element does not have a custom validity error.
   */
  public setCustomValidity(message: string): void {
    return this.#element.nativeElement.setCustomValidity(message);
  }
}
