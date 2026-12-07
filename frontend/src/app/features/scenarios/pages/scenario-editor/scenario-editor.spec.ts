import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ScenarioEditor } from './scenario-editor';

describe('ScenarioEditor', () => {
  let component: ScenarioEditor;
  let fixture: ComponentFixture<ScenarioEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScenarioEditor],
    }).compileComponents();

    fixture = TestBed.createComponent(ScenarioEditor);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
