import { Component, effect, signal } from '@angular/core';
import { form, FormField, validate } from '@angular/forms/signals';
import { SbbCardModule } from '@sbb-esta/lyne-angular/card';
import { SbbCheckboxModule } from '@sbb-esta/lyne-angular/checkbox';
import { SbbFormFieldModule } from '@sbb-esta/lyne-angular/form-field';
import { SbbTitleModule } from '@sbb-esta/lyne-angular/title';
import { SbbToggleSlideModule } from '@sbb-esta/lyne-angular/toggle-slide';
import type { SbbToggleSlideValidateEvent } from '@sbb-esta/lyne-elements/toggle-slide.pure.js';

/**
 * @title Toggle-slide with asynchronous validation
 * @order 6
 */
@Component({
  selector: 'sbb-toggle-slide-async-validation-example',
  templateUrl: 'toggle-slide-async-validation-example.html',
  imports: [
    FormField,
    SbbCardModule,
    SbbCheckboxModule,
    SbbFormFieldModule,
    SbbTitleModule,
    SbbToggleSlideModule,
  ],
})
export class ToggleSlideAsyncValidationExample {
  protected controls = form(signal({ model: false, failValidation: false }), (path) => {
    validate(path.model, () =>
      this.validationResult() === false
        ? {
            kind: 'backendValidation',
            message: `The journey could not be ${this.controls.model().value() ? 'stopped' : 'started'}. Retry later.`,
          }
        : null,
    );
  });

  private validationResult = signal<boolean | null>(null);

  constructor() {
    effect(() => {
      // Place some logic here to react to changes in the toggle-slide value
      console.log(`Toggle slide value changed to: ${this.controls.model().value()}`);
    });
  }

  protected validate(event: SbbToggleSlideValidateEvent): void {
    this.validationResult.set(null);
    event.preventDefaultConditionally(this.validateBackend());
  }

  private async validateBackend(): Promise<boolean> {
    const fails = this.controls.failValidation().value();

    // Simulate a single backend request.
    await new Promise((resolve) => setTimeout(resolve, 1500));

    const isValid = !fails;
    this.validationResult.set(isValid);

    return isValid;
  }
}
