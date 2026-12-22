import { describe, expect, it } from "vitest";

import { withdrawDestinationError, withdrawReviewText } from "./withdraw-destination";

const STREAM_CONTRACT = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const ACCOUNT = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const OTHER_CONTRACT = "CADAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMSST";

describe("withdrawDestinationError", () => {
  it("treats an empty destination as not set", () => {
    expect(withdrawDestinationError("", STREAM_CONTRACT)).toBeNull();
    expect(withdrawDestinationError("   ", STREAM_CONTRACT)).toBeNull();
  });

  it("accepts a valid account or another contract address", () => {
    expect(withdrawDestinationError(ACCOUNT, STREAM_CONTRACT)).toBeNull();
    expect(withdrawDestinationError(` ${ACCOUNT} `, STREAM_CONTRACT)).toBeNull();
    expect(withdrawDestinationError(OTHER_CONTRACT, STREAM_CONTRACT)).toBeNull();
  });

  it("rejects the stream contract address as the destination", () => {
    expect(withdrawDestinationError(STREAM_CONTRACT, STREAM_CONTRACT)).toMatch(/stream contract/);
  });

  it("rejects text that is not a Stellar address", () => {
    expect(withdrawDestinationError("not-an-address", STREAM_CONTRACT)).toMatch(/valid Stellar address/);
  });
});

describe("withdrawReviewText", () => {
  it("names the destination", () => {
    const text = withdrawReviewText("5", ACCOUNT);
    expect(text).toContain("5");
    expect(text).toContain("GAAZ...CWN7");
  });
});
