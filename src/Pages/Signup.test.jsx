import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import signupDeliveryImage from "../assets/signup-delivery.png";
import Signup from "./Signup";

test("signup displays the supplied delivery illustration", () => {
  render(
    <MemoryRouter>
      <Signup />
    </MemoryRouter>
  );

  expect(
    screen.getByRole("img", { name: "Delivery service illustration" })
  ).toHaveAttribute("src", signupDeliveryImage);
});
