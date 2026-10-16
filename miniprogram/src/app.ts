import { childBudget, patchState } from './lib/family.ts';
App({ onHide() { childBudget(false); patchState({adultUntil:0}); } });
