import { describe, expect, it } from "vitest";

import { CalendarTimeRangeError, streamToIcs } from "@/lib/calendar";
import type { StreamView } from "@/types/stream";

const STREAM: StreamView = {
  id: "1",
  sender: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
  recipient: "GBBZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
  token: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  totalAmount: "1000000000",
  withdrawn: "0",
  vested: "0",
  withdrawable: "0",
  locked: "1000000000",
  startTime: "1700000000",
  endTime: "18446744073709551615",
  cliffTime: "1700000000",
  cancelled: false,
  status: "streaming",
  progress: 0,
};

describe("streamToIcs", () => {
  it("throws a typed error for a far future end time", () => {
    expect(() => streamToIcs(STREAM)).toThrow(CalendarTimeRangeError);
  });
});
