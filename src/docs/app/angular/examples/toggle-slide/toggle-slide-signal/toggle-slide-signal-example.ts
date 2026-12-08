import { Component, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { SbbCardModule } from '@sbb-esta/lyne-angular/card';
import { SbbToggleSlideModule } from '@sbb-esta/lyne-angular/toggle-slide';

/**
 * @title Toggle slide with signal forms
 * @order 2
 */
@Component({
  selector: 'sbb-toggle-slide-signal-example',
  templateUrl: 'toggle-slide-signal-example.html',
  imports: [SbbToggleSlideModule, SbbCardModule, FormField],
})
export class ToggleSlideSignalExample {
  protected signalForm = form(signal({ toggleSlide: false }));
}
