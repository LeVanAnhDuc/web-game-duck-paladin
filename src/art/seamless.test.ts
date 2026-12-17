import { describe, expect, it } from "vitest";
import { makeSeamless } from "./seamless";

/** A 1-row image whose pixel x has grey `values[x]`. */
const row = (values: number[]) => ({
  width: values.length,
  height: 1,
  data: Uint8Array.from(values.flatMap((v) => [v, v, v, 255])),
});
const grey = (img: { data: Uint8Array }, x: number): number => img.data[x * 4]!;

describe("makeSeamless", () => {
  it("makes the first and last column identical and leaves the middle alone", () => {
    const src = row([200, 190, 180, 100, 100, 100, 100, 60, 50, 40]);
    const out = makeSeamless(src, 3);
    expect(grey(out, 0)).toBe(grey(out, 9));
    for (let x = 3; x <= 6; x++) expect(grey(out, x)).toBe(grey(src, x));
    expect(out.width).toBe(src.width);
  });

  it("changes nothing for band 0", () => {
    const src = row([1, 2, 3, 4]);
    expect(makeSeamless(src, 0).data).toEqual(src.data);
  });

  it("does not modify its input", () => {
    const src = row([200, 100, 50, 10]);
    const copy = Uint8Array.from(src.data);
    makeSeamless(src, 2);
    expect(src.data).toEqual(copy);
  });
});
