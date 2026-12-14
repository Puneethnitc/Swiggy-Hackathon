import { describe, expect, it } from "vitest";
import { parseHandoff } from "@/features/feature-2/lib/handoff";

describe("parseHandoff", () => {
  it("parses the full MessPass handoff contract", () => {
    const parsed = parseHandoff(
      "?storeId=rest_campus_kitchen&storeName=Campus%20Kitchen&itemId=item_paneer_bowl&itemName=Paneer%20Bowl&price=12900",
    );

    expect(parsed).toEqual({
      storeId: "rest_campus_kitchen",
      storeName: "Campus Kitchen",
      itemId: "item_paneer_bowl",
      itemName: "Paneer Bowl",
      pricePaise: 12_900,
      vertical: "food",
    });
  });

  it("infers Instamart from the store id", () => {
    const parsed = parseHandoff("?storeId=store_campus_instamart&itemId=sku_milk");
    expect(parsed?.vertical).toBe("instamart");
  });

  it("returns null when storeId is missing or malformed", () => {
    expect(parseHandoff("")).toBeNull();
    expect(parseHandoff("?storeId=")).toBeNull();
    expect(parseHandoff("?storeId=bad%20id%3Cscript%3E")).toBeNull();
    expect(parseHandoff("?storeId=" + "x".repeat(101))).toBeNull();
  });

  it("ignores malformed optional values but keeps the store", () => {
    const parsed = parseHandoff(
      "?storeId=rest_wok_roll&itemId=bad%20id&price=12.5&storeName=%00%20",
    );
    expect(parsed).not.toBeNull();
    expect(parsed?.storeId).toBe("rest_wok_roll");
    expect(parsed?.itemId).toBeUndefined();
    expect(parsed?.pricePaise).toBeUndefined();
    expect(parsed?.storeName).toBeUndefined();
  });

  it("rejects unsafe or out-of-range prices", () => {
    expect(parseHandoff("?storeId=rest_a&price=-10")?.pricePaise).toBeUndefined();
    expect(
      parseHandoff("?storeId=rest_a&price=999999999999")?.pricePaise,
    ).toBeUndefined();
  });

  it("truncates long names and strips control characters", () => {
    const longName = `%00${"A".repeat(200)}`;
    const parsed = parseHandoff(`?storeId=rest_a&storeName=${longName}`);
    expect(parsed?.storeName?.length).toBe(120);
  });
});
