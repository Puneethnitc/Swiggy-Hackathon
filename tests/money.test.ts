import { describe, expect, it } from "vitest";
import {
  formatPaise,
  rupeesToPaise,
  splitBill,
  splitDeliveryFee,
  sumPaise,
} from "@/shared/lib/money";

describe("money", () => {
  it("converts rupees to integer paise", () => {
    expect(rupeesToPaise(119.99)).toBe(11999);
    expect(rupeesToPaise(0)).toBe(0);
    expect(rupeesToPaise(120)).toBe(12000);
  });

  it("formats paise as INR", () => {
    expect(formatPaise(11900)).toBe("₹119");
    expect(formatPaise(11950)).toBe("₹119.50");
    expect(formatPaise(11950, { withSymbol: false })).toBe("119.50");
  });

  it("splits delivery equally and keeps the remainder for the host", () => {
    expect(splitDeliveryFee(2500, 4)).toEqual({
      perMemberPaise: 625,
      remainderPaise: 0,
    });
    expect(splitDeliveryFee(2500, 3)).toEqual({
      perMemberPaise: 833,
      remainderPaise: 1,
    });
  });

  it("keeps the exact total for 1–12 members", () => {
    for (let members = 1; members <= 12; members += 1) {
      const subtotals = Array.from(
        { length: members },
        (_, index) => (index + 1) * 137,
      );
      const fee = 2500 + members;
      const hostIndex = members - 1;
      const split = splitBill(subtotals, fee, hostIndex);

      expect(split.sharesPaise).toHaveLength(members);
      expect(sumPaise(split.sharesPaise)).toBe(split.totalPaise);
      expect(split.totalPaise).toBe(sumPaise(subtotals) + fee);
      expect(
        split.sharesPaise[hostIndex] - subtotals[hostIndex],
      ).toBe(split.perMemberFeePaise + split.remainderPaise);
      expect(split.sharesPaise.every(Number.isInteger)).toBe(true);
    }
  });

  it("rejects negative or fractional paise", () => {
    expect(() => rupeesToPaise(-1)).toThrow(RangeError);
    expect(() => splitDeliveryFee(100, 0)).toThrow(RangeError);
    expect(() => splitBill([100], 100, 1)).toThrow(RangeError);
  });
});
