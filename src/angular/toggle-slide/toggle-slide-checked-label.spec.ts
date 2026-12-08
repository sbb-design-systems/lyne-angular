import { Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { SbbToggleSlideCheckedLabel } from './toggle-slide-checked-label';

describe('sbb-toggle-slide-checked-label', () => {
  let fixture: ComponentFixture<TestComponent>, component: TestComponent;

  beforeEach(async () => {
    fixture = TestBed.createComponent(TestComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', async () => {
    expect(component).toBeDefined();
  });
});

@Component({
  template: `<sbb-toggle-slide-checked-label></sbb-toggle-slide-checked-label>`,
  imports: [SbbToggleSlideCheckedLabel],
})
class TestComponent {}
