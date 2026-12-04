import { describe, expect, it } from "vitest";
import App from "../App";

describe("scaffold", () => {
  it("exports a renderable app shell", () => {
    const element = App();

    expect(element.type).toBe("main");
    expect(element.props.className).toBe("app-shell");
  });
});
