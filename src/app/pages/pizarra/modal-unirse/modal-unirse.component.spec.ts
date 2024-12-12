import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ModalUnirseComponent } from './modal-unirse.component';

describe('ModalUnirseComponent', () => {
  let component: ModalUnirseComponent;
  let fixture: ComponentFixture<ModalUnirseComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModalUnirseComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ModalUnirseComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
