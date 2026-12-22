/* @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SelfStreamBadge } from "./self-stream-badge";

const A = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const B = "GBBZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";

describe("SelfStreamBadge", () => {
  it("marks a stream that goes from a wallet to itself, with an accessible name", () => {
    render(<SelfStreamBadge stream={{ sender: A, recipient: A }} />);

    expect(screen.getByRole("img", { name: /self stream/i })).toBeTruthy();
  });

  it("renders nothing for a stream between two wallets", () => {
    render(<SelfStreamBadge stream={{ sender: A, recipient: B }} />);

    expect(screen.queryByTestId("self-stream-badge")).toBeNull();
  });
});
