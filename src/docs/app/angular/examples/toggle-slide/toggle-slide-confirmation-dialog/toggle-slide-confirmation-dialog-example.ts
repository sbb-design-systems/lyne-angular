import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbButtonModule } from '@sbb-esta/lyne-angular/button';
import { SbbCardModule } from '@sbb-esta/lyne-angular/card';
import { SbbDialogModule } from '@sbb-esta/lyne-angular/dialog';
import { SbbTitleModule } from '@sbb-esta/lyne-angular/title';
import { SbbToggleSlideModule } from '@sbb-esta/lyne-angular/toggle-slide';
import type { SbbToggleSlideValidateEvent } from '@sbb-esta/lyne-elements/toggle-slide.pure.js';

/**
 * @title toggle-slide with confirmation dialog
 * @order 8
 */
@Component({
  selector: 'sbb-toggle-slide-confirmation-dialog-example',
  templateUrl: 'toggle-slide-confirmation-dialog-example.html',
  styleUrl: 'toggle-slide-confirmation-dialog-example.scss',
  imports: [
    FormsModule,
    SbbButtonModule,
    SbbCardModule,
    SbbDialogModule,
    SbbTitleModule,
    SbbToggleSlideModule,
  ],
})
export class ToggleSlideConfirmationDialogExample {
  protected signalOn = signal(false);

  protected validate(event: SbbToggleSlideValidateEvent): void {
    event.preventDefaultConditionally(
      // Simulate a backend call with a timeout.
      new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 1500)),
    );
  }
}
