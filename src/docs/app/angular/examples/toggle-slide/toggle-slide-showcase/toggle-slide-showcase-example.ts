import { Component, effect, signal } from '@angular/core';
import { disabled, form, FormField, readonly } from '@angular/forms/signals';
import { SbbCardModule } from '@sbb-esta/lyne-angular/card';
import { SbbCheckboxModule } from '@sbb-esta/lyne-angular/checkbox';
import { SbbRadioButtonModule } from '@sbb-esta/lyne-angular/radio-button';
import { SbbTitleModule } from '@sbb-esta/lyne-angular/title';
import { type SbbToggleSlide, SbbToggleSlideModule } from '@sbb-esta/lyne-angular/toggle-slide';

/**
 * @title toggle-slide with configurable properties
 * @order 1
 */
@Component({
  selector: 'sbb-toggle-slide-showcase-example',
  templateUrl: 'toggle-slide-showcase-example.html',
  imports: [
    FormField,
    SbbCheckboxModule,
    SbbRadioButtonModule,
    SbbTitleModule,
    SbbToggleSlideModule,
    SbbCardModule,
  ],
})
export class ToggleSlideShowcaseExample {
  protected controls = form(
    signal({
      model: false,
      size: null as SbbToggleSlide['size'],
      disabled: false,
      readonly: false,
    }),
    (schemaPath) => {
      disabled(schemaPath.model, { when: ({ valueOf }) => valueOf(schemaPath.disabled) });
      readonly(schemaPath.model, { when: ({ valueOf }) => valueOf(schemaPath.readonly) });
    },
  );

  constructor() {
    effect(() => {
      // Place some logic here to react to changes in the toggle-slide value
      console.log(`Toggle slide value changed to: ${this.controls.model().value()}`);
    });
  }
}
