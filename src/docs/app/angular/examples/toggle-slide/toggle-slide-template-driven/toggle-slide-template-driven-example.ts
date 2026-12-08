import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbCardModule } from '@sbb-esta/lyne-angular/card';
import { SbbToggleSlideModule } from '@sbb-esta/lyne-angular/toggle-slide';

/**
 * @title Toggle slide in a template-driven form
 * @order 4
 */
@Component({
  selector: 'sbb-toggle-slide-template-driven-example',
  templateUrl: 'toggle-slide-template-driven-example.html',
  imports: [FormsModule, SbbToggleSlideModule, SbbCardModule],
})
export class ToggleSlideTemplateDrivenExample {
  protected model = false;
}
