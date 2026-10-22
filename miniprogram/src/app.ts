import { childBudget, revokeAdult } from './lib/family.ts';
App({ onHide() { childBudget(false); revokeAdult(); } });
