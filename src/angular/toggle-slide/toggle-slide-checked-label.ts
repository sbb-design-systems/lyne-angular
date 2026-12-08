import { Directive } from '@angular/core';
import { SbbToggleSlideCheckedLabelElement } from '@sbb-esta/lyne-elements/toggle-slide.pure.js';

/**
 * It displays the label shown while deactivating a `sbb-toggle-slide` (i.e. while sliding it towards the unchecked state).
 * It is meant to be slotted into the unnamed slot of a `sbb-toggle-slide`.
 *
 * @slot  - Use the unnamed slot to add text content to the `sbb-toggle-slide-checked-label`.
 */
@Directive({
  selector: 'sbb-toggle-slide-checked-label',
  exportAs: 'sbbToggleSlideCheckedLabel',
})
export class SbbToggleSlideCheckedLabel {
  static {
    SbbToggleSlideCheckedLabelElement.define();
  }
}
