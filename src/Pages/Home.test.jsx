import { fireEvent, render, screen, within } from "@testing-library/react";
import Home from "./Home";

jest.mock("react-router-dom", () => {
  const React = require("react");
  return {
    Link: ({ to, children, ...props }) =>
      React.createElement("a", { href: to, ...props }, children),
  };
});

test("the mobile menu opens and closes after choosing a section", () => {
  const { container } = render(<Home />);
  const menuButton = screen.getByRole("button", {
    name: "Open navigation menu",
  });

  fireEvent.click(menuButton);
  expect(container.querySelector(".marketing-header")).toHaveClass("mobile-open");
  expect(
    screen.getByRole("button", { name: "Close navigation menu" })
  ).toHaveAttribute("aria-expanded", "true");

  fireEvent.click(
    within(screen.getByRole("navigation", { name: "Main navigation" })).getByRole(
      "link",
      { name: "Services" }
    )
  );
  expect(container.querySelector(".marketing-header")).not.toHaveClass(
    "mobile-open"
  );
});
