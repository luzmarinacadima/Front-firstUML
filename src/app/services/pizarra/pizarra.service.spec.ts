import { TestBed } from '@angular/core/testing';

import { PizarraService } from './pizarra.service';

describe('PizarraService', () => {
  let service: PizarraService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PizarraService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
