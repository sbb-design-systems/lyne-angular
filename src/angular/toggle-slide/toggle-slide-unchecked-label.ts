import { Directive } from '@angular/core';
import { SbbToggleSlideUncheckedLabelElement } from '@sbb-esta/lyne-elements/toggle-slide.pure.js';

/**
 * It displays the label shown while activating a `sbb-toggle-slide` (i.e. while sliding it towards the checked state).
 * It is meant to be slotted into the unnamed slot of a `sbb-toggle-slide`.
 *
 * @slot  - Use the unnamed slot to add text content to the `sbb-toggle-slide-unchecked-label`.
 */
@Directive({
  selector: 'sbb-toggle-slide-unchecked-label',
  exportAs: 'sbbToggleSlideUncheckedLabel',
})
export class SbbToggleSlideUncheckedLabel {
  static {
    SbbToggleSlideUncheckedLabelElement.define();
  }
}
