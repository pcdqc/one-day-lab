import { roadSession } from "../session.ts";
const key = "family-play:v1";
export const {
  readStateChecked,
  readFamilySnapshot,
  childBudget,
  familyClearEpoch,
  roadPrepared,
  prepareRoad,
  setLarge,
} = roadSession({
  read: () => wx.getStorageSync(key),
  write: (record) => wx.setStorageSync(key, record),
});
