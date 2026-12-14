import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SbbCardModule } from '@sbb-esta/lyne-angular/card';
import { SbbToggleSlideModule } from '@sbb-esta/lyne-angular/toggle-slide';

/**
 * @title Toggle slide in a reactive form
 * @order 3
 */
@Component({
  selector: 'sbb-toggle-slide-reactive-example',
  templateUrl: 'toggle-slide-reactive-example.html',
  imports: [SbbToggleSlideModule, ReactiveFormsModule, SbbCardModule],
})
export class ToggleSlideReactiveExample {
  protected control = new FormControl(false);
}
