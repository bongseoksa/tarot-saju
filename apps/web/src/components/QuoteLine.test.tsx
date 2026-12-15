import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { QuoteLine } from "@/components/QuoteLine";

describe("QuoteLine", () => {
  it("quotes the user's note verbatim", () => {
    render(<QuoteLine previous={{ action: "메시지 보내기", status: "failed", note: "답장 없을까 봐 못 보냈어요" }} />);
    expect(screen.getByText("“답장 없을까 봐 못 보냈어요”라고 적으셨죠.")).toBeInTheDocument();
  });
  it("renders nothing without a note", () => {
    const { container } = render(<QuoteLine previous={{ action: "a", status: "done", note: "" }} />);
    expect(container).toBeEmptyDOMElement();
  });
});
