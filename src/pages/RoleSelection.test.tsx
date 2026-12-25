import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import RoleSelection from "./RoleSelection";

describe("RoleSelection", () => {
  it("requires a selected role and clearly reports that persistence is blocked", () => {
    render(
      <MemoryRouter>
        <RoleSelection />
      </MemoryRouter>,
    );

    const travellerRadio = screen.getByRole("radio", { name: /i’m a traveller/i });
    const continueButton = screen.getByRole("button", { name: "Continue as Traveller" });

    expect(continueButton).toBeDisabled();
    fireEvent.click(travellerRadio);
    expect(continueButton).toBeEnabled();
    fireEvent.click(continueButton);

    expect(screen.getByText(/was not saved/i)).toHaveAttribute("role", "alert");
    expect(screen.getByRole("radio", { name: /i’m a traveller/i })).toBeChecked();
  });
});
