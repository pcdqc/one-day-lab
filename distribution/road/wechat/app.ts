import { childBudget } from "./runtime.ts";
App({
  onHide() {
    childBudget(false);
  },
});
